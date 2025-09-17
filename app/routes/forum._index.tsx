import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { useLoaderData, Form, Link } from "react-router";
import { MessageSquare, TrendingUp, Clock, Plus, ArrowUp, ArrowDown, User, Trash2, ShieldCheck } from "lucide-react";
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
import { Skeleton } from "~/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "~/components/ui/dialog";
import { useState } from "react";
import { useNavigate, useNavigation } from "react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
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
  authorEmail?: string;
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
  const navigate = useNavigate();

  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const isAdminEmail = (email?: string) => !!email && adminEmails.includes(email.toLowerCase());

  // Check if the current user is the post author
  const isPostAuthor = user && post && user.id === post.authorId;

  const isOwnPost = !!(user && post && user.id === post.authorId);

  const handleVote = async (voteType: "upvote" | "downvote") => {
    try {
      if (isOwnPost) return; // no-op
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
    e.preventDefault();
    e.stopPropagation();
    try {
      setIsDeleting(true);
      await deletePost({ postId: post._id as any });
      toast.success("Post deleted");
    } catch (error: any) {
      console.error("Error deleting post:", error);
      alert(error.message || "Failed to delete post. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card
      className="hover:shadow-md transition-shadow cursor-pointer"
      onClick={() => navigate(`/forum/post/${post._id}`)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") navigate(`/forum/post/${post._id}`);
      }}
    >
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <CardTitle className="text-lg leading-tight">{post.title}</CardTitle>
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {post.tags.map((tag: string) => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col items-center space-y-2">
            <Button
              variant={userVote === "upvote" ? "default" : "outline"}
              size="sm"
              onClick={(e) => { e.stopPropagation(); handleVote("upvote"); }}
              className="h-8 w-8 p-0"
              disabled={!!isOwnPost}
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">
              {post.score || 0}
            </span>
            <Button
              variant={userVote === "downvote" ? "default" : "outline"}
              size="sm"
              onClick={(e) => { e.stopPropagation(); handleVote("downvote"); }}
              className="h-8 w-8 p-0"
              disabled={!!isOwnPost}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Avatar className="h-5 w-5">
                <AvatarImage src={post.authorImage} />
                <AvatarFallback>
                  <User className="h-3 w-3" />
                </AvatarFallback>
              </Avatar>
              <span className="inline-flex items-center gap-1">
                {post.authorName}
                {isAdminEmail(post.authorEmail) && (
                  <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-800 border border-amber-200">
                    <ShieldCheck className="h-3 w-3" /> Admin
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center space-x-1">
              <MessageSquare className="h-4 w-4" />
              <span>{post.replyCount} replies</span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span>{formatTimeAgo(post.createdAt)}</span>
            {isPostAuthor && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isDeleting}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 h-6 px-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Delete post?</DialogTitle>
                    <DialogDescription>
                      This will permanently remove the post and all replies.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => { const el = document.activeElement as HTMLElement | null; el?.click?.(); }}>Cancel</Button>
                    <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>Confirm Delete</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PostCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <div className="flex gap-2">
              <Skeleton className="h-5 w-12" />
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-5 w-10" />
            </div>
          </div>
          <div className="flex flex-col items-center space-y-2">
            <Skeleton className="h-8 w-8" />
            <Skeleton className="h-4 w-6" />
            <Skeleton className="h-8 w-8" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Skeleton className="h-5 w-5 rounded-full" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="flex items-center space-x-1">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      </CardContent>
    </Card>
  );
}

function PostListSkeleton() {
  return (
    <div className="space-y-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <PostCardSkeleton key={i} />
      ))}
    </div>
  );
}

// Search component
function ForumSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="mb-8">
      <Input
        placeholder="Search posts..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-md"
      />
    </div>
  );
}

// Main forum component
function ForumContent() {
  const [sortBy, setSortBy] = useState<"newest" | "trending" | "activity">("newest");
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const navigation = useNavigation();

  const posts = useQuery(api.forum.getPosts, { sortBy, limit: 20 });
  const [cachedPosts, setCachedPosts] = useState<Post[] | null>(null);
  const isLoading = posts === undefined;
  if (posts && posts !== cachedPosts) setCachedPosts(posts);
  const postsToRender = posts ?? cachedPosts ?? [];

  const searchResults = useQuery(
    api.forum.searchPosts,
    searchQuery.length > 2 ? { query: searchQuery, limit: 50 } : "skip"
  );

  const clientFiltered = (list: Post[], q: string) => {
    const s = q.toLowerCase();
    return list.filter((p) =>
      p.title.toLowerCase().includes(s) ||
      p.content.toLowerCase().includes(s) ||
      (p.tags || []).some((t) => t.toLowerCase().includes(s))
    );
  };

  const displayingSearch = searchQuery.length > 0;
  const isSearchLoading = searchQuery.length > 2 && searchResults === undefined;
  const displayPosts = displayingSearch
    ? (searchQuery.length > 2
        ? (searchResults ?? cachedPosts ?? [])
        : clientFiltered(postsToRender, searchQuery))
    : postsToRender;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" asChild>
            <Link to="/">Back to Home</Link>
          </Button>
          <h1 className="text-3xl font-bold">Forum</h1>
        </div>
        <Button
          onClick={() => navigate("/forum/new")}
          disabled={navigation.state !== "idle"}
        >
          {navigation.state !== "idle" ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Opening...
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" />
              New Post
            </>
          )}
        </Button>
      </div>

      <ForumSearch value={searchQuery} onChange={setSearchQuery} />

      <Tabs value={sortBy} onValueChange={(value) => setSortBy(value as any)}>
        <TabsList>
          <TabsTrigger value="newest" className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-0 focus-visible:border-transparent focus-visible:ring-transparent">
            <Clock className="h-4 w-4" />
            Newest
          </TabsTrigger>
          <TabsTrigger value="trending" className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-0 focus-visible:border-transparent focus-visible:ring-transparent">
            <TrendingUp className="h-4 w-4" />
            Trending
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-0 focus-visible:border-transparent focus-visible:ring-transparent">
            <MessageSquare className="h-4 w-4" />
            Recent Activity
          </TabsTrigger>
        </TabsList>

        <TabsContent value={sortBy} className="mt-2 space-y-6">
          {(isLoading && !cachedPosts) || (isSearchLoading && !cachedPosts) ? (
            <PostListSkeleton />
          ) : displayPosts.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-muted-foreground">No posts found</div>
              <Button asChild className="mt-4">
                <Link to="/forum/new">Create the first post</Link>
              </Button>
            </div>
          ) : (
            displayPosts.map((post) => (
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
    <div className="container mx-auto px-4 py-10 max-w-4xl">
      <Authenticated>
        <ForumContent />
      </Authenticated>
    </div>
  );
}