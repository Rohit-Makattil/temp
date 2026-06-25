"use client";

import HTMLFlipBook from "react-pageflip";
import { forwardRef, ReactNode } from "react";

interface PageProps {
  children: React.ReactNode;
}

const BookPage = forwardRef<
  HTMLDivElement,
  PageProps
>(({ children }, ref) => {
  return (
    <div
      ref={ref}
      className="
      bg-white
      h-full
      w-full
      overflow-hidden
      "
    >
      {children}
    </div>
  );
});


BookPage.displayName = "BookPage";

interface FlipProps {
  leftPage: React.ReactNode;
  rightPage: React.ReactNode;
}

export default function PageFlipContainer({
  leftPage,
  rightPage,
}: FlipProps) {
  return (
    <div className="flex justify-center">

      <HTMLFlipBook
        width={450}
        height={650}
        drawShadow
        showCover
        usePortrait={false}
        flippingTime={1000}
        className=""
        style={{}}
        startPage={0}
        size="fixed"
        minWidth={450}
        maxWidth={450}
        minHeight={650}
        maxHeight={650}
        maxShadowOpacity={0.5}
        mobileScrollSupport
        clickEventForward
        useMouseEvents
        swipeDistance={30}
        autoSize={false}
      >
<BookPage>
  {leftPage}
</BookPage>

<BookPage>
  {rightPage}
</BookPage>
      </HTMLFlipBook>

    </div>
  );
}