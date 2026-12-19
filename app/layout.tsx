import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"卷卷比價｜購物搜尋站",description:"一次搜尋、比較台灣購物平台的價格與實際入手成本",icons:{icon:"/favicon.svg"}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="zh-Hant"><body>{children}</body></html>}
