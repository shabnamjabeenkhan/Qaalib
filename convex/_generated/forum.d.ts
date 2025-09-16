/* eslint-disable */
/**
 * Generated types for forum module.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

export declare const getPosts: FunctionReference<
  "query",
  "public",
  {
    sortBy?: "newest" | "trending" | "activity";
    limit?: number;
    cursor?: string;
  },
  Array<{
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
  }>
>;

export declare const getPost: FunctionReference<
  "query",
  "public",
  { id: string },
  {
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
    replies: Array<{
      _id: string;
      content: string;
      authorId: string;
      authorName?: string;
      authorImage?: string;
      upvotes: number;
      downvotes: number;
      score: number;
      parentReplyId?: string;
      postId: string;
      createdAt: number;
    }>;
    createdAt: number;
    lastActivityAt: number;
  } | null
>;

export declare const createPost: FunctionReference<
  "mutation",
  "public",
  {
    title: string;
    content: string;
    tags?: string[];
    attachments?: Array<{
      type: "image" | "link";
      url: string;
      title?: string;
      storageId?: string;
    }>;
  },
  string
>;

export declare const createReply: FunctionReference<
  "mutation",
  "public",
  {
    postId: string;
    content: string;
    parentReplyId?: string;
    attachments?: Array<{
      type: "image" | "link";
      url: string;
      title?: string;
      storageId?: string;
    }>;
  },
  string
>;

export declare const vote: FunctionReference<
  "mutation",
  "public",
  {
    itemType: "post" | "reply";
    itemId: string;
    voteType: "upvote" | "downvote";
  },
  { action: "created" | "changed" | "removed" }
>;

export declare const getUserVote: FunctionReference<
  "query",
  "public",
  {
    itemType: "post" | "reply";
    itemId: string;
  },
  "upvote" | "downvote" | null
>;

export declare const searchPosts: FunctionReference<
  "query",
  "public",
  {
    query: string;
    limit?: number;
  },
  Array<{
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
  }>
>;