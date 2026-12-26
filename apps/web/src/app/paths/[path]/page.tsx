import { Details } from "@/components/catalog";
export default async function Page({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  return <Details id={(await params).path} />;
}
