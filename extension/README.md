# CareerPilot Fill

Desktop Chrome extension, Manifest V3. No remote scripts, background browsing, persistent host permissions or automatic submission.

1. Download the ZIP from **Fill & track**. Extract it and open chrome://extensions in Chrome. Turn on Developer mode, choose **Load unpacked**, then select the extracted folder containing manifest.json.
2. Select an application in CareerPilot. Review **Details** and **Answers**. Only mark general answers for reuse when appropriate. Never enter passwords, sensitive identifiers, disclosures or declarations in the saved answers.
3. Open the employer's form. When permitted by the employer, open the extension and choose **Scan form**. **Copy unanswered questions** copies the labels of unfilled supported fields. Paste these under **Employer questions** in CareerPilot. Edit suggestions and add any missing answers yourself.
4. Review **Fill & track**, approve and select **Prepare autofill**. While the dialog remains open, open the extension on CareerPilot and select **Take answers**. This copies the approved fields and draft answers to Chrome's session storage. Only use on your own device.
5. On the employer page, open the extension, choose **Scan form**, verify the domain and job, select individual fields and confirm. **Fill selected** writes the selected answers. A page may autosave them immediately. Check every answer and submit yourself. Only then mark the application as submitted in CareerPilot.
6. **Forget** clears the extension's copy, separately from your saved CareerPilot draft. The extension refuses to use expired answers after 30 minutes. It also schedules their deletion and clears them when the browser session ends.

The extension reads visible fields in the active tab's top document when requested. It leaves populated fields, blocked labels, embedded frames, files, checkboxes, custom controls and radio buttons for manual review. Re-scan each page. Labels and form layouts vary. It cannot guarantee a complete application, validate claims or bypass site rules.

To rebuild from the repository root, run `python tools/package_extension.py`.
