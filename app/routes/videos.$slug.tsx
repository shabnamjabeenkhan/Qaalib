import type { Route } from "./+types/videos.$slug";
import { useLoaderData } from "react-router";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useMemo } from "react";

export async function loader({ params }: Route.LoaderArgs) {
  return { slug: params.slug };
}

export default function VideoDetail({ loaderData }: Route.ComponentProps) {
  const data = useQuery(api.videos.getVideoBySlug, { slug: loaderData.slug });
  const resources = useQuery(api.resources.listWithUrls as any, data?.video?._id ? { ownerType: "video", ownerId: data.video._id } as any : undefined);
  if (!data) return <div className="p-6">Loading...</div>;
  if (!data.video) return <div className="p-6">Not found</div>;

  return (
    <div className="container mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-bold">{data.video.title}</h1>
      {data.url ? (
        <video className="w-full max-w-3xl" src={data.url} controls poster={data.posterUrl ?? undefined} />
      ) : (
        <div>No video asset attached yet.</div>
      )}
      {data.video.description && (
        <div className="tiptap text-muted-foreground max-w-none" dangerouslySetInnerHTML={{ __html: data.video.description }} />
      )}
      <div>
        <h2 className="text-lg font-semibold">Resources</h2>
        <ul className="list-disc ml-5">
          {resources?.map((r: any) => (
            <li key={r._id}><a className="text-blue-600 underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a></li>
          )) ?? <li className="text-muted-foreground">No resources</li>}
        </ul>
      </div>
    </div>
  );
}


