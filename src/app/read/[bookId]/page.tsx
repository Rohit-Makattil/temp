"use client";

import { useParams } from "next/navigation";
import BookReader from "../../../components/book/BookReader";

export default function ReadPage() {
  const params = useParams();

  return (
    <BookReader
      bookId={params.bookId as string}
    />
  );
}