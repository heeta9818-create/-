import { APP_NAME } from "../lib/helper/brand";

export const metadata = {
  title: APP_NAME,
  description: "평수랑 고칠 곳을 말하면 아파트 수리비가 대략 얼마인지 알려드려요.",
  // 정식으로 열기 전까지 검색에 나오지 않게 한다.
  robots: { index: false, follow: false },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function HelperLayout({ children }) {
  return (
    <>
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Noto+Sans+KR:wght@400;500;700&display=swap" />
      {children}
    </>
  );
}
