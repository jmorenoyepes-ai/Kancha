import { notFound } from "next/navigation";
import Preview from "./Preview";

export const metadata = { title: "Modelos (desarrollo)", robots: { index: false } };

// Página de desarrollo: revisa el futbolista con esqueleto en todas sus poses
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Preview />;
}
