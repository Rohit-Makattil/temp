"use client";

import { useState } from "react";
import { supabase } from "../../lib/supabase";

export default function UploadModal() {
  const [uploading, setUploading] = useState(false);

  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    setUploading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        alert("Please login first");
        return;
      }
      const extension =
        file.name.split(".").pop();

      const fileName =
        `${user.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } =
        await supabase.storage
          .from("books")
          .upload(fileName, file);

      if (uploadError) {
        alert(uploadError.message);
        return;
      }

      const { error: dbError } =
        await supabase.from("books").insert({
          user_id: user.id,
          title: file.name.replace(".pdf", ""),
          file_path: fileName,
     });

      if (dbError) {
        console.log("DB ERROR:", dbError);

        alert(
          JSON.stringify(
          dbError,
          null,
          2
         )
     );

    return;
 }

      alert("Book uploaded successfully");

      window.location.reload();
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label
        className="
        bg-amber-600
        text-white
        px-6
        py-3
        rounded-lg
        cursor-pointer
        "
      >
        {uploading
          ? "Uploading..."
          : "Upload Book"}

        <input
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={handleUpload}
        />
      </label>
    </div>
  );
}