import "@fontsource-variable/inter";
import "@fontsource-variable/lora";
import "./style.css";
export const metadata = {
  title: "Namiot Spotkania",
  description: "Codzienna modlitwa Słowem Bożym",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/logo.svg", apple: "/180.png" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Namiot",
  },
};
export const viewport = { themeColor: "#050505", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body>{children}</body>
    </html>
  );
}
