/**
 * The PDF tools listed on /tools. Each live tool gets its own page at
 * /tools/<slug> (titles and descriptions are written for search), and the
 * home page, header and sitemap all read from this list.
 */

export type ToolIconName = "merge" | "split" | "organize" | "images" | "edit" | "word";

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
}

export const PDF_TOOLS: PdfTool[] = [
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    short: "Join several PDFs into one file, in the order you choose.",
    heading: "Merge PDF files",
    description:
      "Combine several PDF files into one PDF for free. Drag to set the order, then download. Works in your browser, files are never uploaded.",
    keywords: ["merge pdf", "combine pdf", "join pdf files", "merge pdf free"],
    icon: "merge",
    status: "live",
    steps: [
      "Select or drop the PDF files you want to join.",
      "Drag the files into the order you want.",
      "Click Merge PDF and your file downloads.",
    ],
  },
  {
    slug: "split-pdf",
    name: "Split PDF",
    short: "Take out the pages you need, or save every page as its own PDF.",
    heading: "Split a PDF",
    description:
      "Split a PDF for free: pick the pages you want as a new PDF, or save every page as a separate file. Runs in your browser, nothing is uploaded.",
    keywords: ["split pdf", "extract pdf pages", "separate pdf pages", "split pdf free"],
    icon: "split",
    status: "live",
    steps: [
      "Select or drop one PDF file.",
      "Tap the pages you want to keep, or choose every page separately.",
      "Click Split PDF and your file downloads.",
    ],
  },
  {
    slug: "organize-pdf",
    name: "Organize PDF",
    short: "Reorder, rotate and delete pages, or add pages from another PDF.",
    heading: "Organize PDF pages",
    description:
      "Rearrange PDF pages for free: drag pages into a new order, rotate them, delete the ones you do not need, then download. No upload, no sign up.",
    keywords: ["organize pdf", "reorder pdf pages", "rotate pdf", "delete pdf pages", "rearrange pdf"],
    icon: "organize",
    status: "live",
    steps: [
      "Select or drop a PDF file. You can add more PDFs later.",
      "Drag pages to reorder them, and use the buttons to rotate or delete.",
      "Click Save PDF and your file downloads.",
    ],
  },
  {
    slug: "images-to-pdf",
    name: "Images to PDF",
    short: "Turn photos of your notes or JPG and PNG images into one PDF.",
    heading: "Images to PDF",
    description:
      "Convert JPG, PNG and phone photos into one PDF for free. Reorder and rotate images, choose A4 or Letter, then download. Nothing is uploaded.",
    keywords: ["jpg to pdf", "image to pdf", "png to pdf", "photo to pdf", "images to pdf"],
    icon: "images",
    status: "live",
    steps: [
      "Select or drop your photos or images.",
      "Drag them into order and rotate any that are sideways.",
      "Pick the page size, then click Convert to PDF.",
    ],
  },
  {
    slug: "edit-pdf",
    name: "Edit PDF",
    short: "Add text, signatures, images and highlights to a PDF.",
    heading: "Edit PDF",
    description: "Add text, signatures, images and highlights to any PDF.",
    keywords: [],
    icon: "edit",
    status: "soon",
    steps: [],
  },
  {
    slug: "word-to-pdf",
    name: "Word to PDF",
    short: "Convert Word documents (.docx) into PDF files.",
    heading: "Word to PDF",
    description: "Convert Word documents into PDF.",
    keywords: [],
    icon: "word",
    status: "soon",
    steps: [],
  },
];

export const LIVE_TOOLS = PDF_TOOLS.filter((t) => t.status === "live");

export const getTool = (slug: string): PdfTool | undefined => LIVE_TOOLS.find((t) => t.slug === slug);
