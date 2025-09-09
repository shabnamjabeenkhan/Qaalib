import type { Route } from "./+types/admin";
import { useUser } from "@clerk/react-router";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useState } from "react";

export async function loader(_: Route.LoaderArgs) {
  return {};
}

export default function AdminPage(_: Route.ComponentProps) {
  const { user } = useUser();
  const adminEmail = import.meta.env.VITE_ADMIN_EMAIL || "admin@example.com";
  const isAdmin = !!user?.primaryEmailAddress?.emailAddress && user.primaryEmailAddress.emailAddress === adminEmail;

  const createVideo = useMutation(api.videos.createVideo);
  const generateUploadUrl = useMutation(api.videos.generateUploadUrl);
  const attachAsset = useMutation(api.videos.attachAsset);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [file, setFile] = useState<File | null>(null);

  if (!isAdmin) {
    return <div className="p-6">Not authorized.</div>;
  }

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!file) return;
    const videoId = await createVideo({ slug, title });
    const url = await generateUploadUrl();
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    const json = await res.json();
    await attachAsset({ videoId, storageId: json.storageId });
    setFile(null);
    setTitle("");
    setSlug("");
    alert("Uploaded");
  };

  return (
    <div className="container mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-bold">Admin Upload</h1>
      <form onSubmit={handleSubmit} className="space-y-3">
        <input className="border p-2 w-full" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="border p-2 w-full" placeholder="Slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button className="border px-3 py-2" type="submit">Create + Upload</button>
      </form>
    </div>
  );
}


