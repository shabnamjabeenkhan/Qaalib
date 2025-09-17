import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { useLoaderData, Form, useActionData, useNavigation } from "react-router";
import { useState, useEffect } from "react";
import { Suspense } from "react";
import { ArrowLeft, Plus, X, Link as LinkIcon, ImagePlus, Upload } from "lucide-react";
import { Authenticated } from "convex/react";
import { useMutation } from "convex/react";
import { api } from "convex/_generated/api";
import { Button } from "~/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Badge } from "~/components/ui/badge";
import { Link } from "react-router";
import { useDropzone } from "react-dropzone";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog";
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

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const title = formData.get("title") as string;
  const content = formData.get("content") as string;
  const tags = formData.get("tags") as string;
  const links = formData.get("links") as string;

  // Validate required fields
  if (!title || !content) {
    return { error: "Title and content are required" };
  }

  if (title.length < 5 || title.length > 200) {
    return { error: "Title must be between 5 and 200 characters" };
  }

  if (content.length < 10 || content.length > 10000) {
    return { error: "Content must be between 10 and 10,000 characters" };
  }

  // Parse tags and links
  const parsedTags = tags
    ? tags.split(",").map(t => t.trim()).filter(t => t.length > 0).slice(0, 5)
    : [];

  const attachments: Array<{
    type: "image" | "link";
    url: string;
    title?: string;
  }> = [];

  // Parse links
  if (links) {
    const linkUrls = links.split("\n").map(l => l.trim()).filter(l => l.length > 0);
    for (const url of linkUrls) {
      if (url.startsWith("http://") || url.startsWith("https://")) {
        attachments.push({
          type: "link",
          url,
          title: url
        });
      }
    }
  }

  return {
    postData: {
      title,
      content,
      tags: parsedTags,
      attachments: attachments.length > 0 ? attachments : undefined
    }
  };
}

// Tag input component
function TagInput({ tags, onTagsChange }: { tags: string[]; onTagsChange: (tags: string[]) => void }) {
  const [inputValue, setInputValue] = useState("");

  const addTag = (tag: string) => {
    const trimmedTag = tag.trim().toLowerCase();
    if (trimmedTag && !tags.includes(trimmedTag) && tags.length < 5) {
      onTagsChange([...tags, trimmedTag]);
    }
    setInputValue("");
  };

  const removeTag = (tagToRemove: string) => {
    onTagsChange(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {tags.map((tag, index) => (
          <Badge key={index} variant="secondary" className="flex items-center gap-1">
            {tag}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => removeTag(tag)}
              className="h-4 w-4 p-0 hover:bg-transparent"
            >
              <X className="h-3 w-3" />
            </Button>
          </Badge>
        ))}
      </div>
      <Input
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyPress={handleKeyPress}
        onBlur={() => addTag(inputValue)}
        placeholder="Add tags (press Enter or comma to add)"
        disabled={tags.length >= 5}
      />
      <div className="text-xs text-muted-foreground">
        {tags.length}/5 tags used
      </div>
    </div>
  );
}

// Image upload component
function ImageUpload({ onImagesChange }: { onImagesChange: (images: string[]) => void }) {
  const [images, setImages] = useState<string[]>([]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp']
    },
    maxFiles: 5,
    maxSize: 5 * 1024 * 1024, // 5MB
    onDrop: (acceptedFiles) => {
      // In a real app, you'd upload these to your storage service
      // For now, we'll create object URLs for preview
      const newImages = acceptedFiles.map(file => URL.createObjectURL(file));
      const allImages = [...images, ...newImages].slice(0, 5);
      setImages(allImages);
      onImagesChange(allImages);
    }
  });

  const removeImage = (indexToRemove: number) => {
    const newImages = images.filter((_, index) => index !== indexToRemove);
    setImages(newImages);
    onImagesChange(newImages);
  };

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-primary/50"
        }`}
      >
        <input {...getInputProps()} />
        <ImagePlus className="mx-auto h-12 w-12 text-muted-foreground mb-2" />
        {isDragActive ? (
          <p>Drop the images here...</p>
        ) : (
          <div>
            <p className="font-medium">Click to upload images or drag and drop</p>
            <p className="text-sm text-muted-foreground mt-1">
              PNG, JPG, GIF up to 5MB each (max 5 images)
            </p>
          </div>
        )}
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {images.map((image, index) => (
            <div key={index} className="relative group">
              <img
                src={image}
                alt={`Upload ${index + 1}`}
                className="w-full h-32 object-cover rounded-lg"
              />
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => removeImage(index)}
                className="absolute top-2 right-2 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// New post form component
function NewPostForm() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [links, setLinks] = useState("");
  const [images, setImages] = useState<string[]>([]);

  const createPost = useMutation(api.forum.createPost);
  const navigation = useNavigation();
  const actionData = useActionData<typeof action>();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorOpen, setErrorOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handle form submission via Convex
  useEffect(() => {
    if (actionData && "postData" in actionData && actionData.postData) {
      const submitPost = async () => {
        try {
          setIsSubmitting(true);
          const postId = await createPost(actionData.postData);
          toast.success("Post created");
          // Redirect to the new post
          window.location.href = `/forum/post/${postId}`;
        } catch (error: any) {
          console.error("Error creating post:", error);
          // Handle ConvexError shape { data: { message } } or plain Error
          const convexMessage = error?.data?.message || error?.message;
          setErrorMessage(
            convexMessage ||
              "We couldn't create your post due to content guidelines or validation. Please review and try again."
          );
          setErrorOpen(true);
        } finally {
          setIsSubmitting(false);
        }
      };

      submitPost();
    }
  }, [actionData, createPost]);

  const isLoading = navigation.state === "submitting" || isSubmitting;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" asChild>
          <Link to="/forum">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Forum
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Create New Post</h1>
      </div>

      {actionData && "error" in actionData && (
        <div className="bg-destructive/15 border border-destructive/20 rounded-lg p-4">
          <p className="text-destructive font-medium">{actionData.error}</p>
        </div>
      )}

      <Form method="post" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Post Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                name="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What's your question or topic?"
                required
                maxLength={200}
                disabled={isLoading}
                className="mt-2"
              />
              <div className="text-xs text-muted-foreground mt-1">
                {title.length}/200 characters
              </div>
            </div>

            <div>
              <Label htmlFor="content">Content *</Label>
              <Textarea
                id="content"
                name="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Describe your question or share your thoughts in detail..."
                className="mt-2 min-h-[200px] resize-y"
                required
                maxLength={10000}
                disabled={isLoading}
              />
              <div className="text-xs text-muted-foreground mt-1">
                {content.length}/10,000 characters
              </div>
            </div>

            {/* Tags/Links removed per UX request */}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImagePlus className="h-5 w-5" />
              Images (optional)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ImageUpload onImagesChange={setImages} />
            <div className="text-xs text-muted-foreground mt-2">
              Images help illustrate your post and make it more engaging
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-between pt-4">
          <div className="text-sm text-muted-foreground">
            Posts are automatically moderated for content guidelines
          </div>
          <Button type="submit" disabled={isLoading || !title.trim() || !content.trim()}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating Post...
              </>
            ) : (
              "Create Post"
            )}
          </Button>
        </div>
      </Form>

      <Dialog open={errorOpen} onOpenChange={setErrorOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cannot create post</DialogTitle>
            <DialogDescription>
              {errorMessage || "Your post could not be created due to moderation or validation."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setErrorOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function NewPost() {
  const { userId } = useLoaderData<typeof loader>();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Authenticated>
        <Suspense fallback={<div>Loading...</div>}>
          <NewPostForm />
        </Suspense>
      </Authenticated>
    </div>
  );
}