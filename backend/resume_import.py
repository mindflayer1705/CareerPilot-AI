import io
from functools import lru_cache
from pathlib import PurePath
from threading import Lock
from zipfile import BadZipFile, ZipFile

MAX_UPLOAD_BYTES = 15_000_000
MAX_RESUME_TEXT = 30_000
MAX_PDF_PAGES = 25
MAX_OCR_PAGES = 8
MAX_DOCX_EXPANDED_BYTES = 40_000_000
IMPORT_LOCK = Lock()


class ResumeImportError(ValueError):
    """An upload error that can be shown to the applicant."""


@lru_cache(maxsize=1)
def ocr_engine():
    from onnxruntime import disable_telemetry_events
    from rapidocr_onnxruntime import RapidOCR

    disable_telemetry_events()
    return RapidOCR(intra_op_num_threads=2, inter_op_num_threads=1)


def read_scanned_page(page):
    import pymupdf as fitz

    scale = min(2.5, 2000 / max(page.rect.width, page.rect.height))
    pixmap = page.get_pixmap(matrix=fitz.Matrix(scale, scale), colorspace=fitz.csRGB, alpha=False)
    try:
        lines, _ = ocr_engine()(pixmap.tobytes("png"))
    except Exception as exc:
        raise ResumeImportError(
            "Scan recognition could not run. Paste the resume text, or upload a searchable PDF or DOCX."
        ) from exc
    return "\n".join(line[1] for line in lines or [])


def read_pdf(data):
    import pymupdf as fitz

    try:
        with fitz.open(stream=data, filetype="pdf") as document:
            if document.needs_pass:
                raise ResumeImportError("This PDF is password-protected. Upload an unlocked copy or paste your resume text.")
            if document.page_count > MAX_PDF_PAGES:
                raise ResumeImportError(f"Upload a resume PDF with {MAX_PDF_PAGES} pages or fewer, or paste the relevant text.")
            pages = []
            scanned = 0
            for page in document:
                text = page.get_text(sort=True).strip()
                readable = sum(char.isalnum() for char in text)
                # Some scanned pages have a selectable footer or a broken font map.
                if not readable or text.count("�") > readable or (readable < 24 and page.get_image_info()):
                    scanned += 1
                    if scanned > MAX_OCR_PAGES:
                        raise ResumeImportError(f"This PDF has more than {MAX_OCR_PAGES} pages that need scan recognition. Upload a shorter PDF or paste the text.")
                    scanned_text = read_scanned_page(page)
                    if sum(char.isalnum() for char in scanned_text) > readable or text.count("�") > readable:
                        text = scanned_text
                pages.append(text)
            return "\n\n".join(pages)
    except (fitz.FileDataError, RuntimeError) as exc:
        raise ResumeImportError("This PDF could not be opened. Export or download it again as a PDF, or paste your resume text.") from exc


def read_docx(data):
    from docx import Document
    from docx.oxml.ns import qn
    from lxml.etree import XMLSyntaxError

    try:
        with ZipFile(io.BytesIO(data)) as archive:
            if sum(entry.file_size for entry in archive.infolist()) > MAX_DOCX_EXPANDED_BYTES:
                raise ResumeImportError("This DOCX expands beyond the import limit. Save a copy without large images or paste the text.")
        document = Document(io.BytesIO(data))
    except ResumeImportError:
        raise
    except (BadZipFile, XMLSyntaxError, KeyError, OSError, ValueError, RuntimeError) as exc:
        raise ResumeImportError("This DOCX could not be opened. Save it again in Word or Google Docs as .docx, or paste your resume text.") from exc

    paragraph_tag, text_tag = qn("w:p"), qn("w:t")
    tab_tag, break_tag = qn("w:tab"), qn("w:br")
    omitted = {qn("w:del"), qn("w:moveFrom"), "{http://schemas.openxmlformats.org/markup-compatibility/2006}Fallback"}

    def paragraph_text(node):
        for child in node:
            if child.tag in omitted or child.tag == paragraph_tag:
                continue
            if child.tag == text_tag:
                yield child.text or ""
            elif child.tag == tab_tag:
                yield "\t"
            elif child.tag == break_tag:
                yield "\n"
            else:
                yield from paragraph_text(child)

    def paragraphs(node):
        if node.tag in omitted:
            return
        if node.tag == paragraph_tag:
            text = "".join(paragraph_text(node)).strip()
            if text:
                yield text
        for child in node:
            yield from paragraphs(child)

    # Contacts are often in a Word header. Each linked header part is used once.
    parts = dict.fromkeys(
        part for _, part in document.part.related_parts.items()
        if part.content_type.endswith("wordprocessingml.header+xml")
    )
    return "\n".join(line for element in [*(part.element for part in parts), document.element.body]
                     for line in paragraphs(element))


def read_txt(data):
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        try:
            text = data.decode("utf-16")
        except UnicodeError as exc:
            raise ResumeImportError("This text file has a damaged character encoding. Save it as UTF-8 or paste the text.") from exc
    else:
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError:
            try:
                text = data.decode("cp1252")
            except UnicodeDecodeError as exc:
                raise ResumeImportError("Save this text file as UTF-8 or paste the text.") from exc
    if any(ord(char) < 32 and char not in "\n\r\t" for char in text):
        raise ResumeImportError("This file does not contain plain text. Upload it in its original format or paste the text.")
    return text


def extract_resume(filename, data):
    if not data:
        raise ResumeImportError("The uploaded file is empty. Choose a different file or paste your resume text.")
    suffix = PurePath(filename.strip()).suffix.lower()
    readers = {".pdf": read_pdf, ".docx": read_docx, ".txt": read_txt}
    if suffix not in readers:
        raise ResumeImportError("Upload a .pdf, .docx or .txt file. For older Word .doc files, save a copy as .docx or paste the text.")
    # PDF rendering and the shared OCR model run one import at a time.
    with IMPORT_LOCK:
        text = readers[suffix](data).strip()
    if not any(char.isalnum() for char in text):
        raise ResumeImportError("No readable text was found. Try a clearer scan or paste your resume text.")
    if len(text) > MAX_RESUME_TEXT:
        raise ResumeImportError("The extracted resume exceeds 30,000 characters. Upload a shorter file or paste the relevant text.")
    return text
