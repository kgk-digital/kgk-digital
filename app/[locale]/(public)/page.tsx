import { useTranslations } from "next-intl";
import { Container } from "@/components/ui/Container";

export default function HomePage() {
  const t = useTranslations("HomePage");

  // <main> comes from the (public) layout.
  return (
    <Container className="py-8">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-2">{t("subtitle")}</p>
    </Container>
  );
}
