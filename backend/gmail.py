import base64
import os
from email.message import EmailMessage
from email.utils import parseaddr
from pathlib import Path

from .agents import clean_html, resume_file
from .resume_review import formatted_file
from . import store

SCOPES = ["https://www.googleapis.com/auth/gmail.send", "https://www.googleapis.com/auth/gmail.readonly"]


def token_path():
    if store.PROFILE_SCOPE.get() == store.DEFAULT_PROFILE_ID and os.getenv("GMAIL_TOKEN_FILE"):
        return Path(os.environ["GMAIL_TOKEN_FILE"])
    return store.data_dir() / "gmail-token.json"


def connect():
    from google_auth_oauthlib.flow import InstalledAppFlow

    path = token_path()
    credentials = InstalledAppFlow.from_client_secrets_file(
        os.getenv("GMAIL_CLIENT_FILE", "gmail-client.json"), SCOPES
    ).run_local_server(host="localhost", port=0)
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
        handle.write(credentials.to_json())


def service():
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    return build("gmail", "v1", credentials=Credentials.from_authorized_user_file(
        str(token_path()), SCOPES), cache_discovery=False)


def message_id(email_id, nonce):
    return f"careerpilot.{nonce}.{email_id}@careerpilot.local"


def send(api, item, from_email, nonce):
    message = EmailMessage()
    message["From"] = from_email
    message["To"] = item["recipient"]
    message["Subject"] = item["subject"]
    message["Message-ID"] = f"<{message_id(item['id'], nonce)}>"
    message.set_content(item["body"])
    render = formatted_file if item.get("resume_review") not in (None, "{}") else resume_file
    message.add_attachment(render(item["tailored"], "pdf"), maintype="application",
                           subtype="pdf", filename="Resume.pdf")
    raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
    return api.users().messages().send(userId="me", body={"raw": raw}).execute()


def find_sent(api, email_id, nonce):
    messages = api.users().messages()
    result = messages.list(userId="me", q=f"in:sent rfc822msgid:{message_id(email_id, nonce)}").execute()
    return next(iter(result.get("messages", [])), None)


def body_text(messages, message_id_value, part):
    def collect(node):
        mime = node.get("mimeType", "")
        data = node.get("body", {}).get("data")
        attachment = node.get("body", {}).get("attachmentId")
        if not data and attachment and not node.get("filename") and mime in {"text/plain", "text/html"}:
            data = messages.attachments().get(userId="me", messageId=message_id_value, id=attachment).execute().get("data")
        if data and mime in {"text/plain", "text/html"} and not node.get("filename"):
            decoded = base64.urlsafe_b64decode(data + "=" * (-len(data) % 4)).decode("utf-8", "replace")
            return ([decoded], []) if mime == "text/plain" else ([], [clean_html(decoded)])
        plain, markup = [], []
        for child in node.get("parts", []):
            child_plain, child_markup = collect(child)
            plain.extend(child_plain)
            markup.extend(child_markup)
        return plain, markup

    plain, markup = collect(part)
    return "\n".join(plain or markup)[:30000]


def replies(api, thread_id, sender):
    messages = api.users().messages()
    thread = api.users().threads().get(userId="me", id=thread_id, format="full").execute()
    for message in sorted(thread.get("messages", []), key=lambda item: int(item.get("internalDate", 0))):
        payload = message["payload"]
        headers = {pair["name"].lower(): pair["value"] for pair in payload.get("headers", [])}
        address = parseaddr(headers.get("from", ""))[1].lower()
        if not address or sender.lower() == address or "SENT" in message.get("labelIds", []):
            continue
        yield (message["id"], address, headers.get("subject", ""), body_text(messages, message["id"], payload),
               headers.get("auto-submitted", "").lower() not in {"", "no"}, int(message.get("internalDate", 0)))


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Authorize Gmail for one local CareerPilot profile.")
    parser.add_argument("--profile", help="Profile ID from Settings. Defaults to the active profile.")
    args = parser.parse_args()
    store.init_registry()
    selected = args.profile or store.active_profile()
    person = next((person for person in store.people() if person["id"] == selected), None)
    if not person:
        parser.error("Profile does not exist.")
    with store.profile_scope(selected):
        print(f"Authorizing Gmail for {person['label']}. Choose the Gmail account that belongs to this profile.")
        connect()
        print("Gmail connected. Return to CareerPilot.")
