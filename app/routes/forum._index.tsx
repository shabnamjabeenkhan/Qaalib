import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { useLoaderData, Form, Link } from "react-router";
import { Suspense } from "react";
import { MessageSquare, TrendingUp, Clock, Plus, ArrowUp, ArrowDown, User, Trash2 } from "lucide-react";
import { Authenticated } from "convex/react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/react-router";
import { api } from "convex/_generated/api";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Input } from "~/components/ui/input";
import { useState } from "react";
import { isFeatureEnabled } from "../../config";
export async function loader(args: LoaderFunctionArgs) {
  const { request } = args;

  // Check if auth is enabled
  if (!isFeatureEnabled('auth')) {
    throw redirect('/dashboard');
  }

  const { getAuth } = await import("@clerk/react-router/ssr.server");
  const { userId } = await getAuth(args);

  if (!userId) {
    throw redirect('/sign-in');
  }

  return { userId };
}

// Format time for display
function formatTimeAgo(timestamp: number) {
  const now = Date.now();
  const diff = now - timestamp;

  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

// Post card component
interface Post {
  _id: string;
  title: string;
  content: string;
  authorId: string;
  authorName?: string;
  authorImage?: string;
  upvotes: number;
  downvotes: number;
  replyCount: number;
  score: number;
  tags?: string[];
  createdAt: number;
  lastActivityAt: number;
}

function PostCard({ post }: { post: Post }) {
  const { user } = useUser();
  const vote = useMutation(api.forum.vote);
  const deletePost = useMutation(api.forum.deletePost);
  const userVote = useQuery(api.forum.getUserVote, { itemType: "post", itemId: post._id });
  const [isDeleting, setIsDeleting] = useState(false);

  // Check if the current user is the post author
  const isPostAuthor = user && post && user.id === post.authorId;

  const handleVote = async (voteType: "upvote" | "downvote") => {
    try {
      await vote({
        itemType: "post",
        itemId: post._id,
        voteType
      });
    } catch (error) {
      console.error("Error voting:", error);
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent navigation to post detail

    if (!confirm("Are you sure you want to delete this post? This action cannot be undone and will also delete all replies.")) {
      return;
    }

    try {
      setIsDeleting(true);
      await deletePost({ postId: post._id as any });
    } catch (error: any) {
      console.error("Error deleting post:", error);
      alert(error.message || "Failed to delete post. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <Link to={`/forum/post/${post._id}`} className="hover:underline">
              <CardTitle className="text-lg leading-tight">{post.title}</CardTitle>
            </Link>
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {post.tags.map((tag: string) => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col items-center space-y-1">
            <Button
              variant={userVote === "upvote" ? "default" : "outline"}
              size="sm"
              onClick={() => handleVote("upvote")}
              className="h-8 w-8 p-0"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">
              {post.score || 0}
            </span>
            <Button
              variant={userVote === "downvote" ? "default" : "outline"}
              size="sm"
              onClick={() => handleVote("downvote")}
              className="h-8 w-8 p-0"
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Avatar className="h-5 w-5">
                <AvatarImage src={post.authorImage} />
                <AvatarFallback>
                  <User className="h-3 w-3" />
                </AvatarFallback>
              </Avatar>
              <span>{post.authorName}</span>
            </div>
            <div className="flex items-center space-x-1">
              <MessageSquare className="h-4 w-4" />
              <span>{post.replyCount} replies</span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span>{formatTimeAgo(post.createdAt)}</span>
            {isPostAuthor && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
                className="text-destructive hover:text-destructive hover:bg-destructive/10 h-6 px-2"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Search component
function ForumSearch() {
  const [searchQuery, setSearchQuery] = useState("");
  const searchResults = useQuery(
    api.forum.searchPosts,
    searchQuery.length > 2 ? { query: searchQuery, limit: 10 } : "skip"
  );

  return (
    <div className="mb-6">
      <Input
        placeholder="Search posts..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="max-w-md"
      />
      {searchQuery.length > 2 && searchResults && searchResults.length > 0 && (
        <div className="mt-4 space-y-3">
          <h3 className="font-medium">Search Results</h3>
          {searchResults.map((post) => (
            <PostCard key={post._id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}

// Main forum component
function ForumContent() {
  const [sortBy, setSortBy] = useState<"newest" | "trending" | "activity">("newest");

  const posts = useQuery(api.forum.getPosts, { sortBy, limit: 20 });

  if (!posts) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-muted-foreground">Loading posts...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Forum</h1>
        <Button asChild>
          <Link to="/forum/new">
            <Plus className="mr-2 h-4 w-4" />
            New Post
          </Link>
        </Button>
      </div>

      <ForumSearch />

      <Tabs value={sortBy} onValueChange={(value) => setSortBy(value as any)}>
        <TabsList>
          <TabsTrigger value="newest" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Newest
          </TabsTrigger>
          <TabsTrigger value="trending" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Trending
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Recent Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value={sortBy} className="space-y-4">
          {posts.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-muted-foreground">No posts found</div>
              <Button asChild className="mt-4">
                <Link to="/forum/new">Create the first post</Link>
              </Button>
            </div>
          ) : (
            posts.map((post) => (
              <PostCard key={post._id} post={post} />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function ForumIndex() {
  const { userId } = useLoaderData<typeof loader>();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Authenticated>
        <Suspense fallback={<div>Loading forum...</div>}>
          <ForumContent />
        </Suspense>
      </Authenticated>
    </div>
  );
}