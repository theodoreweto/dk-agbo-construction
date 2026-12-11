# Project documentation

This folder contains the handover documentation for the DK Agbo Construction Ltd website and staff portal.

| File | Audience | Purpose |
| --- | --- | --- |
| `client-handover.md` / `.html` / `.pdf` | Management and office staff | Plain-English guide to the site, portal and day-to-day operations |
| `technical-documentation.md` / `.html` / `.pdf` | Developers and maintainers | Architecture, database, security, deployment and maintenance reference |
| `index.html` | Everyone | Landing page linking both reports |

## Regenerate

The Markdown files are the editable source. Run:

```bash
npm run docs
```

This rebuilds the styled HTML reports and, when Microsoft Edge or Google Chrome is installed, fresh PDF copies. The generated HTML is self-contained with embedded print CSS.

## Export to Word

1. Open the required `.html` file in Microsoft Word.
2. Choose **File → Save As** and select **Word Document (`.docx`)**.
3. Check page breaks, table widths and the cover page before distributing.

## Export to PDF manually

Open the HTML report in a modern browser and choose **Print → Save as PDF**. Use A4 paper, default margins and enable background graphics so the cover and table shading are preserved.

## Screenshots

Both reports list the screenshots that should be captured during handover. Screenshots are intentionally not embedded because they contain live customer data and date quickly. Store the captured set alongside the project records with the suggested filenames.
