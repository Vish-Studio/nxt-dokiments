import type { Metadata } from "next";

import { CompaniesPage } from "@/components/website/companies-page/companies-page";
import { pageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  description:
    "Send consistent, professional quotations, contracts and invoices faster. Dokiments gives companies saved templates and a reusable client book.",
  path: "/for-companies",
  title: "For companies",
});

const Page = () => <CompaniesPage />;

export default Page;
