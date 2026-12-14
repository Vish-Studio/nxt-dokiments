import type { Icon } from "@phosphor-icons/react";
import {
  AddressBook,
  Briefcase,
  Buildings,
  Coins,
  DeviceMobile,
  FilePdf,
  FilePlus,
  FileText,
  FolderSimpleStar,
  GraduationCap,
  Lightning,
  Receipt,
  ShieldCheck,
  Stack,
  Storefront,
  Tag,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";

/** The icons an editor can pick; the names match `iconOptions` in `tina/fields.ts`. */
const icons: Record<string, Icon> = {
  AddressBook,
  Briefcase,
  Buildings,
  Coins,
  DeviceMobile,
  FilePdf,
  FilePlus,
  FileText,
  FolderSimpleStar,
  GraduationCap,
  Lightning,
  Receipt,
  ShieldCheck,
  Stack,
  Storefront,
  Tag,
  UsersThree,
};

export const iconFor = (name: string | null | undefined): Icon =>
  (name ? icons[name] : undefined) ?? FileText;
