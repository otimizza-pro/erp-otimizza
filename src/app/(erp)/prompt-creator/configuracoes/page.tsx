import { redirect } from "next/navigation";

export default async function ContentSettingsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  if (tab === "publicos") redirect("/strategy?tab=publicos");
  if (tab === "perfil") redirect("/strategy?tab=dna");
  redirect("/social/editorial");
}
