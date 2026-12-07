"use client";

import dynamic from "next/dynamic";

/** The cropper (react-easy-crop) only downloads when an image is picked. */
export const ImageEditorModal = dynamic(
  () => import("@/features/admin/image-editor/ImageEditorModal").then((m) => m.ImageEditorModal),
  { ssr: false }
);
