/**
 * The PDF tools listed on /tools. Each live tool gets its own page at
 * /tools/<slug> (titles and descriptions are written for search), and the
 * home page, header and sitemap all read from this list.
 */

export type ToolIconName = "merge" | "split" | "organize" | "images" | "edit" | "word" | "compress" | "rotate" | "numbers" | "watermark" | "jpg" | "lock" | "unlock";

export interface PdfTool {
  slug: string;
  /** Short name on cards and buttons. */
  name: string;
  /** One line for the tool card. */
  short: string;
  /** Page heading. */
  heading: string;
  /** Meta description. */
  description: string;
  keywords: string[];
  icon: ToolIconName;
  /** "soon" tools show on /tools as a card only, with no page yet. */
  status: "live" | "soon";
  steps: string[];
  /** "X is..." answer of about 50 words, shown first under the tool (quotable by search and AI answers). */
  answer: string;
  faqs: { q: string; a: string }[];
}

/** When the tool pages last changed, for the sitemap. */
export const TOOLS_UPDATED = "2026-10-29";

export const PDF_TOOLS: PdfTool[] = [
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    short: "Join several PDFs into one file, in the order you choose.",
    heading: "Merge PDF files",
    description:
      "Combine several PDF files into one PDF for free. Drag to set the order, then download.",
    keywords: ["merge pdf", "combine pdf", "join pdf files", "merge pdf free"],
    icon: "merge",
    status: "live",
    steps: [
      "Select or drop the PDF files you want to join.",
      "Drag the files into the order you want.",
      "Click Merge PDF and your file downloads.",
    ],
    answer:
      "Merge PDF is a free online tool that joins two or more PDF files into a single PDF. You add your files, drag them into the order you want, and download one combined document. It is useful for putting assignment pages, scanned notes and cover sheets into one file before you submit.",
    faqs: [
      {
        q: "How do I merge PDF files for free?",
        a: "Open Merge PDF, select or drop two or more PDF files, drag them into the order you want, then click Merge PDF. The combined file downloads straight away.",
      },
      {
        q: "Can I change the order of the files?",
        a: "Yes. Drag any file card to a new position before you merge. The files are joined from first to last in the order shown.",
      },
      {
        q: "Is there a limit on how many PDFs I can merge?",
        a: "There is no fixed limit. Very large files take longer, because the work is done by your device, so merging dozens of big scans can take a minute.",
      },
    ],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    short: "Take out the pages you need, or save every page as its own PDF.",
    heading: "Split a PDF",
    description:
      "Split a PDF for free: pick the pages you want as a new PDF, or save every page as a separate file.",
    keywords: ["split pdf", "extract pdf pages", "separate pdf pages", "split pdf free"],
    icon: "split",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Tap the pages you want to keep, or choose every page separately.",
      "Click Split PDF and your file downloads.",
    ],
    answer:
      "Split PDF is a free online tool that takes pages out of a PDF. You can pick the exact pages you need and save them as a new PDF, or save every page as its own PDF file in one .zip download. It is handy for sending only part of a document.",
    faqs: [
      {
        q: "How do I extract pages from a PDF?",
        a: "Open Split PDF, select your file, keep the Pick pages mode, tap the pages you want, and click Split PDF. The chosen pages download as one new PDF.",
      },
      {
        q: "Can I save every page as a separate PDF?",
        a: "Yes. Choose Every page separately in the panel. Each page becomes its own PDF and they all download together in one .zip file.",
      },
      {
        q: "Does splitting change the quality of my PDF?",
        a: "No. Pages are copied as they are, so text, images and links keep their original quality.",
      },
    ],
  },
  {
    slug: "organize-pdf",
    name: "Organize PDF",
    short: "Reorder, rotate and delete pages, or add pages from another PDF.",
    heading: "Organize PDF pages",
    description:
      "Rearrange PDF pages for free: drag pages into a new order, rotate them, delete the ones you do not need, then download.",
    keywords: ["organize pdf", "reorder pdf pages", "rotate pdf", "delete pdf pages", "rearrange pdf"],
    icon: "organize",
    status: "live",
    steps: [
      "Select or drop a PDF file. You can add more PDFs later.",
      "Drag pages to reorder them, and use the buttons to rotate or delete.",
      "Click Save PDF and your file downloads.",
    ],
    answer:
      "Organize PDF is a free online tool for rearranging the pages of a PDF. You can drag pages into a new order, rotate pages that are sideways, delete pages you do not need, and add pages from another PDF, then download the result as one file.",
    faqs: [
      {
        q: "How do I reorder pages in a PDF?",
        a: "Open Organize PDF, select your file, then drag the page thumbnails into the order you want. Click Organize and the reordered PDF downloads.",
      },
      {
        q: "Can I rotate or delete single pages?",
        a: "Yes. Each page has its own rotate and delete buttons. You can also rotate every page at once from the side panel.",
      },
      {
        q: "Can I add pages from another PDF?",
        a: "Yes. Click Add another PDF to put its pages into the same grid, then drag them where they belong.",
      },
    ],
  },
  {
    slug: "images-to-pdf",
    name: "Images to PDF",
    short: "Turn photos of your notes or JPG and PNG images into one PDF.",
    heading: "Images to PDF",
    description:
      "Convert JPG, PNG and phone photos into one PDF for free. Reorder and rotate images, choose A4 or Letter, then download.",
    keywords: ["jpg to pdf", "image to pdf", "png to pdf", "photo to pdf", "images to pdf"],
    icon: "images",
    status: "live",
    steps: [
      "Select or drop your photos or images.",
      "Drag them into order and rotate any that are sideways.",
      "Pick the page size, then click Convert to PDF.",
    ],
    answer:
      "Images to PDF is a free online converter that turns JPG, PNG, WebP and phone photos into one PDF, with one image per page. You can reorder and rotate the images and choose A4, Letter or image-sized pages, which makes it ideal for photographed notes and handwritten assignments.",
    faqs: [
      {
        q: "How do I convert JPG to PDF?",
        a: "Open Images to PDF, select your JPG or PNG images, drag them into order, pick a page size and margin, then click Convert to PDF.",
      },
      {
        q: "Can I turn phone photos of my notes into one PDF?",
        a: "Yes. Select all the photos at once, rotate any that are sideways, and they are combined into one PDF with a page for each photo.",
      },
      {
        q: "Which image formats are supported?",
        a: "JPG, PNG, WebP, GIF and BMP images all work.",
      },
    ],
  },
  {
    slug: "edit-pdf",
    name: "Edit PDF",
    short: "Add text, signatures, images and highlights to a PDF.",
    heading: "Edit PDF",
    description:
      "Edit a PDF for free: type text, sign, highlight and add images on any page, then download.",
    keywords: ["edit pdf", "add text to pdf", "sign pdf", "highlight pdf", "fill pdf", "edit pdf free"],
    icon: "edit",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Pick Text, Highlight, Signature or Image and click on a page to add it. Drag to move it.",
      "Click Save PDF and your file downloads.",
    ],
    answer:
      "Edit PDF is a free online PDF editor for adding content on top of a PDF. You can type text anywhere on a page, highlight passages, draw or upload a signature, and place images, then download the edited PDF. It is a quick way to fill in forms and sign documents.",
    faqs: [
      {
        q: "How do I add text to a PDF?",
        a: "Open Edit PDF, select your file, choose Text in the toolbar, click where the text should go, and type. Drag the text to move it, then click Save PDF.",
      },
      {
        q: "Can I sign a PDF online?",
        a: "Yes. Choose Signature, draw or type your signature, then click on the page to place it. You can drag and resize it before saving.",
      },
      {
        q: "Can I edit the existing text in a PDF?",
        a: "Edit PDF adds new text, highlights, signatures and images on top of the page. It does not change the text that is already in the file.",
      },
    ],
  },
  {
    slug: "compress-pdf",
    name: "Compress PDF",
    short: "Make a PDF smaller so it fits upload and email limits.",
    heading: "Compress PDF",
    description:
      "Compress a PDF for free: shrink scanned and photo-heavy PDFs to fit upload and email limits.",
    keywords: ["compress pdf", "reduce pdf size", "shrink pdf", "make pdf smaller", "compress pdf free"],
    icon: "compress",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Pick how much to compress it.",
      "Click Compress PDF and the smaller file downloads.",
    ],
    answer:
      "Compress PDF is a free online tool that makes PDF files smaller. It shrinks the photos and scanned pages inside a PDF so the file fits upload limits on school portals and email attachments. You choose recommended, less or extreme compression, and the result shows how much space was saved.",
    faqs: [
      {
        q: "How do I reduce the size of a PDF?",
        a: "Open Compress PDF, select your file, choose a compression level, and click Compress PDF. The smaller file downloads and the page shows the size before and after.",
      },
      {
        q: "Which compression level should I choose?",
        a: "Recommended keeps good quality and text that can still be selected. Extreme gives the smallest file by turning each page into an image, so text can no longer be selected. Less compression keeps the highest quality.",
      },
      {
        q: "Why did my PDF not get much smaller?",
        a: "PDFs that are mostly text are already small. Compression helps most with scanned documents and PDFs full of photos.",
      },
    ],
  },
  {
    slug: "word-to-pdf",
    name: "Word to PDF",
    short: "Convert Word documents (.docx) into PDF files.",
    heading: "Word to PDF",
    description:
      "Convert Word documents (.docx) to PDF for free, with headings, lists, tables and images.",
    keywords: ["word to pdf", "docx to pdf", "convert word to pdf", "word to pdf free"],
    icon: "word",
    status: "live",
    steps: [
      "Select or drop a Word file (.docx).",
      "Pick the page size.",
      "Click Convert to PDF and your file downloads.",
    ],
    answer:
      "Word to PDF is a free online converter that turns Word documents (.docx) into PDF files. It keeps headings, paragraphs, lists, tables and pictures, and lets you choose A4 or US Letter pages, so you can submit an assignment as a PDF without opening Microsoft Word.",
    faqs: [
      {
        q: "How do I convert a Word document to PDF?",
        a: "Open Word to PDF, select your .docx file, choose A4 or US Letter, and click Convert to PDF. The PDF downloads when it is ready.",
      },
      {
        q: "Can I convert old .doc files?",
        a: "Not directly. Open the file in Word or Google Docs, save it as .docx, then convert that file.",
      },
      {
        q: "Will my PDF look exactly like the Word file?",
        a: "Text, headings, lists, tables and pictures are kept. Fonts and spacing may differ a little from Word.",
      },
    ],
  },
  {
    slug: "rotate-pdf",
    name: "Rotate PDF",
    short: "Turn sideways or upside-down pages the right way up.",
    heading: "Rotate PDF pages",
    description:
      "Rotate PDF pages for free: turn single pages or the whole document left or right, then download the fixed PDF.",
    keywords: ["rotate pdf", "rotate pdf pages", "turn pdf page", "rotate pdf free"],
    icon: "rotate",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Click the rotate button on a page, or turn all pages from the panel.",
      "Click Rotate PDF and your file downloads.",
    ],
    answer:
      "Rotate PDF is a free online tool that turns PDF pages the right way up. You can rotate one page at a time or every page at once, left or right in 90 degree steps, and download the fixed PDF. It is handy for scans and phone photos that came out sideways.",
    faqs: [
      {
        q: "How do I rotate just one page of a PDF?",
        a: "Open Rotate PDF, select your file, and click the rotate button on the page you want to turn. Each click turns it 90 degrees clockwise. Then click Rotate PDF.",
      },
      {
        q: "Is the rotation saved permanently?",
        a: "Yes. The downloaded PDF keeps the new orientation in every PDF reader.",
      },
    ],
  },
  {
    slug: "add-page-numbers",
    name: "Page numbers",
    short: "Add page numbers to a PDF, in the position and style you like.",
    heading: "Add page numbers to PDF",
    description:
      "Add page numbers to a PDF for free: choose the position, the style (1, Page 1, Page 1 of 9) and the first number, then download.",
    keywords: ["add page numbers to pdf", "number pdf pages", "pdf page numbers", "paginate pdf"],
    icon: "numbers",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Choose where the numbers go, their style and the first number.",
      "Click Add page numbers and your file downloads.",
    ],
    answer:
      "Add page numbers is a free online tool that writes page numbers on every page of a PDF. You choose the corner or edge, a style such as 1, Page 1 or Page 1 of 9, the first number and the text size. It is useful for assignments and reports that must be numbered.",
    faqs: [
      {
        q: "Can I start numbering from a number other than 1?",
        a: "Yes. Set First number in the panel, for example 3 if a cover page and contents come before page 1.",
      },
      {
        q: "Where can the numbers go?",
        a: "At the top or bottom of the page, on the left, in the middle or on the right.",
      },
    ],
  },
  {
    slug: "add-watermark",
    name: "Add watermark",
    short: "Stamp text like DRAFT or CONFIDENTIAL across every page.",
    heading: "Add watermark to PDF",
    description:
      "Add a text watermark to a PDF for free: type your text, choose colour, size, opacity and angle, and stamp it on every page.",
    keywords: ["watermark pdf", "add watermark to pdf", "pdf watermark", "stamp pdf"],
    icon: "watermark",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Type the watermark text and choose its look.",
      "Click Add watermark and your file downloads.",
    ],
    answer:
      "Add watermark is a free online tool that stamps text such as DRAFT, CONFIDENTIAL or your name across every page of a PDF. You can choose the colour, size, how see-through it is and whether it runs diagonally or straight, and preview it on the pages before you download.",
    faqs: [
      {
        q: "Can I make the watermark see-through?",
        a: "Yes. Pick Light, Medium or Strong opacity. Light lets the page show clearly through the watermark.",
      },
      {
        q: "Can I remove a watermark later?",
        a: "The watermark is written into the page, so keep your original file if you may need a copy without it.",
      },
    ],
  },
  {
    slug: "pdf-to-jpg",
    name: "PDF to JPG",
    short: "Save every page of a PDF as a JPG image.",
    heading: "PDF to JPG",
    description:
      "Convert PDF to JPG for free: every page becomes a high-quality JPG image, downloaded together in one .zip file.",
    keywords: ["pdf to jpg", "pdf to image", "convert pdf to jpg", "pdf to jpeg"],
    icon: "jpg",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Choose normal or high image quality.",
      "Click Convert to JPG and your images download.",
    ],
    answer:
      "PDF to JPG is a free online converter that turns each page of a PDF into a JPG image. A one-page PDF downloads as a single image, and longer PDFs download as one .zip file with an image for every page. Choose normal quality for sharing or high quality for printing.",
    faqs: [
      {
        q: "How are the images downloaded?",
        a: "A single page downloads as one JPG. Several pages come in one .zip file, named by page number.",
      },
      {
        q: "What quality are the JPG images?",
        a: "Normal quality is 150 DPI, good for screens. High quality is 300 DPI, sharp enough to print.",
      },
    ],
  },
  {
    slug: "protect-pdf",
    name: "Protect PDF",
    short: "Lock a PDF with a password so only people you tell can open it.",
    heading: "Protect PDF with a password",
    description:
      "Password protect a PDF for free: lock it with strong AES-256 encryption so only people with the password can open it.",
    keywords: ["protect pdf", "password protect pdf", "encrypt pdf", "lock pdf"],
    icon: "lock",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Type a password twice.",
      "Click Protect PDF and the locked file downloads.",
    ],
    answer:
      "Protect PDF is a free online tool that locks a PDF with a password using AES-256 encryption. Anyone who opens the protected file must type the password first, in any PDF reader. It is a simple way to keep marks sheets, personal documents and answer keys away from the wrong people.",
    faqs: [
      {
        q: "How strong is the protection?",
        a: "The PDF is encrypted with AES-256, the strongest standard encryption PDF readers support.",
      },
      {
        q: "What if I forget the password?",
        a: "It cannot be recovered, so keep it somewhere safe and keep an unlocked copy of important files.",
      },
    ],
  },
  {
    slug: "unlock-pdf",
    name: "Unlock PDF",
    short: "Remove the password and printing or copying limits from a PDF.",
    heading: "Unlock PDF",
    description:
      "Unlock a PDF for free: remove the open password (when you know it) and printing, copying and editing restrictions.",
    keywords: ["unlock pdf", "remove pdf password", "pdf password remover", "unlock pdf free"],
    icon: "unlock",
    status: "live",
    steps: [
      "Select or drop a locked PDF file.",
      "Type its password if it asks for one.",
      "Click Unlock PDF and the unlocked file downloads.",
    ],
    answer:
      "Unlock PDF is a free online tool that removes protection from a PDF. If the PDF asks for a password to open, you type it once and get a copy that opens without it. If the PDF only blocks printing, copying or editing, those limits are removed without a password.",
    faqs: [
      {
        q: "Can I unlock a PDF without the password?",
        a: "If the PDF asks for a password to open, you need that password. PDFs that only block printing or copying can be unlocked without one.",
      },
      {
        q: "Is it allowed to unlock a PDF?",
        a: "Only unlock PDFs that you own or have permission to change.",
      },
    ],
  },
];

export const LIVE_TOOLS = PDF_TOOLS.filter((t) => t.status === "live");

export const getTool = (slug: string): PdfTool | undefined => LIVE_TOOLS.find((t) => t.slug === slug);
