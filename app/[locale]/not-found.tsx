import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFoundPage() {
  const t = useTranslations("NotFoundPage");

  return (
    <main className="p-8">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-2">{t("description")}</p>
      <Link href="/" className="mt-4 inline-block underline">
        {t("backHome")}
      </Link>
    </main>
  );
}
