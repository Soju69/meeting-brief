import "./globals.css";

export const metadata = {
  title: "Итог — резюме встречи",
  description: "Превратите текст встречи в краткое резюме и список задач с цитатами.",
  icons: { icon: "/favicon.svg" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
