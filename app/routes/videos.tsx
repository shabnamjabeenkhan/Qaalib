import type { Route } from "./+types/videos";
import { useLoaderData, Link } from "react-router";
import { api } from "../../convex/_generated/api";
import { useQuery } from "convex/react";

export async function loader(_: Route.LoaderArgs) {
  return {};
}

export default function VideosIndex(_: Route.ComponentProps) {
  const videos = useQuery(api.videos.listVideos, {});

  if (!videos) return <div className="p-6">Loading...</div>;
  return (
    <div className="container mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Videos</h1>
      <ul className="space-y-2">
        {videos.map((v: any) => (
          <li key={v._id}>
            <Link className="text-blue-600 underline" to={`/videos/${v.slug}`}>
              {v.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}


