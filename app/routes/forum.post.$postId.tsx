import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { useLoaderData, Form, useActionData, useNavigation } from "react-router";
import { useState, useEffect } from "react";
import { Suspense } from "react";
import { ArrowLeft, ArrowUp, ArrowDown, MessageSquare, User, Reply, Link as LinkIcon, ExternalLink, Trash2, ShieldCheck } from "lucide-react";
import { Authenticated } from "convex/react";
import { useQuery, useMutation } from "convex/react";
import { useUser } from "@clerk/react-router";
import { api } from "convex/_generated/api";
import { Button } from "~/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Link } from "react-router";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "~/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { isFeatureEnabled } from "../../config";
export async function loader(args: LoaderFunctionArgs) {
  const { request, params } = args;

  // Check if auth is enabled
  if (!isFeatureEnabled('auth')) {
    throw redirect('/dashboard');
  }

  const { getAuth } = await import("@clerk/react-router/ssr.server");
  const { userId } = await getAuth(args);

  if (!userId) {
    throw redirect('/sign-in');
  }

  const { postId } = params;
  if (!postId) {
    throw redirect('/forum');
  }

  return { userId, postId };
}

export async function action({ request, params }: ActionFunctionArgs) {
  const { postId } = params;
  if (!postId) {
    throw redirect('/forum');
  }

  const formData = await request.formData();
  const content = formData.get("content") as string;
  const parentReplyId = formData.get("parentReplyId") as string || undefined;

  // Validate required fields
  if (!content || content.trim().length === 0) {
    return { error: "Reply content is required" };
  }

  if (content.length < 5 || content.length > 5000) {
    return { error: "Reply must be between 5 and 5,000 characters" };
  }

  return {
    replyData: {
      postId,
      content: content.trim(),
      parentReplyId: parentReplyId || undefined
    }
  };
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

// Reply component
function ReplyCard({ reply, onReply }: { reply: any; onReply: (replyId: string) => void }) {
  const vote = useMutation(api.forum.vote);
  const deleteReply = useMutation(api.forum.deleteReply);
  const userVote = useQuery(api.forum.getUserVote, { itemType: "reply", itemId: reply._id });

  const [showReplyForm, setShowReplyForm] = useState(false);

  const handleVote = async (voteType: "upvote" | "downvote") => {
    try {
      await vote({
        itemType: "reply",
        itemId: reply._id,
        voteType
      });
    } catch (error) {
      console.error("Error voting:", error);
    }
  };

  const { user } = useUser();
  const adminEmailsRaw = (import.meta as any).env?.VITE_ADMIN_EMAILS || (import.meta as any).env?.VITE_ADMIN_EMAIL || "admin@example.com";
  const adminEmails = String(adminEmailsRaw).split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  const canDeleteReply = !!user && (user.id === reply.authorId || (user.emailAddresses?.[0]?.emailAddress && reply.authorEmail && user.emailAddresses[0].emailAddress.toLowerCase() === reply.authorEmail.toLowerCase()));
  const isAdminReply = !!reply.authorEmail && adminEmails.includes(reply.authorEmail.toLowerCase());

  return (
    <Card className="ml-4 border-l-4 border-l-muted">
      <CardContent className="pt-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-3">
            <div className="flex items-center space-x-3">
              <Avatar className="h-8 w-8">
                <AvatarImage src={reply.authorImage} />
                <AvatarFallback>
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="font-medium inline-flex items-center gap-1">
                  {reply.authorName}
                  {isAdminReply && (
                    <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-800 border border-amber-200">
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatTimeAgo(reply.createdAt)}
                </div>
              </div>
            </div>

            <div className="prose prose-sm max-w-none">
              <p className="whitespace-pre-wrap">{reply.content}</p>
            </div>

            {reply.attachments && reply.attachments.length > 0 && (
              <div className="space-y-2">
                {reply.attachments.map((attachment: any, index: number) => (
                  <div key={index}>
                    {attachment.type === "link" && (
                      <a
                        href={attachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 text-sm"
                      >
                        <LinkIcon className="h-4 w-4" />
                        {attachment.title || attachment.url}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {attachment.type === "image" && (
                      <img
                        src={attachment.url}
                        alt="Reply attachment"
                        className="max-w-md rounded-lg border"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowReplyForm(!showReplyForm)}
                className="text-muted-foreground hover:text-foreground"
              >
                <Reply className="mr-1 h-4 w-4" />
                Reply
              </Button>
              {canDeleteReply && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Delete reply?</DialogTitle>
                      <DialogDescription>
                        This will permanently remove this reply and any nested replies.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => { const el = document.activeElement as HTMLElement | null; el?.click?.(); }}>Cancel</Button>
                      <Button
                        variant="destructive"
                        onClick={async () => {
                          try {
                            await deleteReply({ replyId: reply._id });
                            toast.success("Reply deleted");
                          } catch (e: any) {
                            alert(e.message || "Failed to delete reply");
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>

            {showReplyForm && (
              <div className="mt-4 pt-4 border-t">
                <ReplyForm
                  postId={reply.postId}
                  parentReplyId={reply._id}
                  onSuccess={() => setShowReplyForm(false)}
                />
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
              {reply.score || 0}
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
      </CardContent>
    </Card>
  );
}

// Reply form component
function ReplyForm({
  postId,
  parentReplyId,
  onSuccess
}: {
  postId: string;
  parentReplyId?: string;
  onSuccess?: () => void;
}) {
  const [content, setContent] = useState("");
  const createReply = useMutation(api.forum.createReply);
  const navigation = useNavigation();
  const actionData = useActionData<typeof action>();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorOpen, setErrorOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handle form submission via Convex
  useEffect(() => {
    if (actionData && "replyData" in actionData && actionData.replyData &&
        actionData.replyData.parentReplyId === parentReplyId) {
      const submitReply = async () => {
        try {
          setIsSubmitting(true);
          await createReply({
            ...actionData.replyData,
            postId: actionData.replyData.postId as any,
            parentReplyId: actionData.replyData.parentReplyId as any
          });
          setContent("");
          onSuccess?.();
        } catch (error: any) {
          console.error("Error creating reply:", error);
          const convexMessage = error?.data?.message || error?.message;
          setErrorMessage(
            convexMessage ||
              "We couldn't post your reply due to content guidelines or validation. Please review and try again."
          );
          setErrorOpen(true);
        } finally {
          setIsSubmitting(false);
        }
      };

      submitReply();
    }
  }, [actionData, createReply, parentReplyId, onSuccess]);

  useEffect(() => {
    if (actionData && "error" in actionData && actionData.error) {
      setErrorMessage(actionData.error);
      setErrorOpen(true);
    }
  }, [actionData]);

  const isLoading = navigation.state === "submitting" || isSubmitting;
  const tooShort = content.trim().length < 5;

  return (
    <Form method="post" className="space-y-5">
      <div>
        <Label htmlFor={`reply-${parentReplyId || 'main'}`}>
          {parentReplyId ? "Reply to this comment" : "Add a reply"}
        </Label>
        <Textarea
          id={`reply-${parentReplyId || 'main'}`}
          name="content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Share your thoughts..."
          className="mt-2 min-h-[100px] resize-y"
          required
          maxLength={5000}
          disabled={isLoading}
        />
        {parentReplyId && (
          <input type="hidden" name="parentReplyId" value={parentReplyId} />
        )}
        <div className="text-xs text-muted-foreground mt-1">
          {content.length}/5,000 characters {tooShort && <span className="text-destructive">(min 5)</span>}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Replies are automatically moderated for content guidelines
        </div>
        <div className="flex gap-2">
          {parentReplyId && onSuccess && (
            <Button
              type="button"
              variant="outline"
              onClick={onSuccess}
              disabled={isLoading}
            >
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isLoading || tooShort}>
            {isLoading ? "Posting..." : "Post Reply"}
          </Button>
        </div>
      </div>

      <Dialog open={errorOpen} onOpenChange={setErrorOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cannot post reply</DialogTitle>
            <DialogDescription>
              {errorMessage || "Your reply could not be posted due to moderation or validation."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setErrorOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Form>
  );
}

// Post detail component
function PostDetailContent({ postId }: { postId: string }) {
  const { user } = useUser();
  const post = useQuery(api.forum.getPost, { id: postId as any });
  const vote = useMutation(api.forum.vote);
  const deletePost = useMutation(api.forum.deletePost);
  const userVote = useQuery(api.forum.getUserVote, { itemType: "post", itemId: postId });
  const [replySort, setReplySort] = useState<"earliest" | "most-upvoted" | "latest">("earliest");

  const [isDeleting, setIsDeleting] = useState(false);

  // Check if the current user is the post author
  const isPostAuthor = user && post && user.id === post.authorId;

  const isOwnPost = user && post && user.id === post.authorId;

  const handleVote = async (voteType: "upvote" | "downvote") => {
    try {
      if (isOwnPost) return;
      await vote({
        itemType: "post",
        itemId: postId,
        voteType
      });
    } catch (error) {
      console.error("Error voting:", error);
    }
  };

  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      await deletePost({ postId: postId as any });
      toast.success("Post deleted");
      window.location.href = "/forum";
    } catch (error: any) {
      console.error("Error deleting post:", error);
      alert(error.message || "Failed to delete post. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!post) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-muted-foreground">Loading post...</div>
      </div>
    );
  }

  if (post === null) {
    return (
      <div className="text-center py-8">
        <h2 className="text-2xl font-bold mb-2">Post Not Found</h2>
        <p className="text-muted-foreground mb-4">
          This post may have been removed or you don't have permission to view it.
        </p>
        <Button asChild>
          <Link to="/forum">Back to Forum</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" asChild>
          <Link to="/forum">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Forum
          </Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link to="/">
            Back to Home
          </Link>
        </Button>
      </div>

      {/* Main Post */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-3">
              <CardTitle className="text-2xl leading-tight">{post.title}</CardTitle>

              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {post.tags.map((tag: string) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={post.authorImage} />
                      <AvatarFallback>
                        <User className="h-3 w-3" />
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium">{post.authorName}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {formatTimeAgo(post.createdAt)}
                  </span>
                  <div className="flex items-center space-x-1 text-sm text-muted-foreground">
                    <MessageSquare className="h-4 w-4" />
                    <span>{post.replies?.length || 0} replies</span>
                  </div>
                </div>

                {isPostAuthor && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isDeleting}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        {isDeleting ? "Deleting..." : "Delete"}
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
                        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                          {isDeleting ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Deleting...</>) : "Confirm Delete"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center space-y-1">
              <Button
                variant={userVote === "upvote" ? "default" : "outline"}
                size="sm"
                onClick={() => handleVote("upvote")}
                className="h-8 w-8 p-0"
                disabled={isOwnPost}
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
                disabled={isOwnPost}
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="prose prose-sm max-w-none">
            <p className="whitespace-pre-wrap">{post.content}</p>
          </div>

          {post.attachments && post.attachments.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-medium">Attachments</h4>
              <div className="space-y-2">
                {post.attachments.map((attachment: any, index: number) => (
                  <div key={index}>
                    {attachment.type === "link" && (
                      <a
                        href={attachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-blue-600 hover:text-blue-800"
                      >
                        <LinkIcon className="h-4 w-4" />
                        {attachment.title || attachment.url}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {attachment.type === "image" && (
                      <img
                        src={attachment.url}
                        alt="Post attachment"
                        className="max-w-2xl rounded-lg border"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reply Form */}
      <Card>
        <CardHeader>
          <CardTitle>Add a Reply</CardTitle>
        </CardHeader>
        <CardContent>
          <ReplyForm postId={postId} />
        </CardContent>
      </Card>

      {/* Replies */}
      {post.replies && post.replies.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">Replies ({post.replies.length})</h3>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Sort</span>
              <Select value={replySort} onValueChange={(v: any) => setReplySort(v)}>
                <SelectTrigger className="h-8 w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="earliest">Earliest</SelectItem>
                  <SelectItem value="most-upvoted">Most upvoted</SelectItem>
                  <SelectItem value="latest">Latest</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {(post.replies as any[])
            .slice()
            .sort((a, b) => {
              const value = replySort;
              if (value === "latest") return (b.createdAt ?? 0) - (a.createdAt ?? 0);
              if (value === "most-upvoted") return (b.score ?? 0) - (a.score ?? 0);
              return (a.createdAt ?? 0) - (b.createdAt ?? 0);
            })
            .filter((reply: any) => !reply.parentReplyId) // Only show top-level replies
            .map((reply: any) => (
              <div key={reply._id} className="space-y-4">
                <ReplyCard
                  reply={reply}
                  onReply={(replyId) => {
                    // Handle nested reply if needed
                  }}
                />

                {/* Show nested replies */}
                {(post.replies as any[])
                  .slice()
                  .sort((a, b) => {
                    const value = replySort;
                    if (value === "latest") return (b.createdAt ?? 0) - (a.createdAt ?? 0);
                    if (value === "most-upvoted") return (b.score ?? 0) - (a.score ?? 0);
                    return (a.createdAt ?? 0) - (b.createdAt ?? 0);
                  })
                  .filter((r: any) => r.parentReplyId === reply._id)
                  .map((nestedReply: any) => (
                    <div key={nestedReply._id} className="ml-8">
                      <ReplyCard
                        reply={nestedReply}
                        onReply={(replyId) => {
                          // Handle nested reply
                        }}
                      />
                    </div>
                  ))}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

export default function PostDetail() {
  const { userId, postId } = useLoaderData<typeof loader>();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Authenticated>
        <Suspense fallback={<div>Loading post...</div>}>
          <PostDetailContent postId={postId} />
        </Suspense>
      </Authenticated>
    </div>
  );
}