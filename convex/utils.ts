import { v } from "convex/values";

// Helper function to get a typed ID validator
export const getId = (tableName: string) => {
  return v.id(tableName as any);
};