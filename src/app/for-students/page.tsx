import type { Metadata } from "next";

import { StudentsPage } from "@/components/website/students-page/students-page";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Build a CV that looks the part and send your first quotation or invoice. Dokiments is free to start for students.",
  path: "/for-students",
  title: "For students",
});

const Page = () => <StudentsPage />;

export default Page;
