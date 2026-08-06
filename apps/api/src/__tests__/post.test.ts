import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import app from "../app";
import Post from "../models/Post";
import User from "../models/User";

let mongoServer: MongoMemoryServer;

const JWT_SECRET = "test-secret";

const createUser = async (email: string) => {
  return User.create({
    email,
    password: "Password123!",
    firstName: "Test",
    lastName: "User",
    role: "customer",
  });
};

const createToken = (userId: string) => {
  return jwt.sign({ id: userId }, JWT_SECRET, {
    expiresIn: "1h",
  });
};

const getPostsFromResponse = (body: unknown): unknown[] => {
  if (Array.isArray(body)) {
    return body;
  }

  if (
    typeof body === "object" &&
    body !== null &&
    "posts" in body &&
    Array.isArray(body.posts)
  ) {
    return body.posts;
  }

  return [];
};

beforeAll(async () => {
  process.env.JWT_SECRET = JWT_SECRET;

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  await Promise.all([Post.deleteMany({}), User.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe("Posts API", () => {
  describe("DELETE /api/v1/posts/:id", () => {
    it("allows the owner to delete a post", async () => {
      const owner = await createUser("owner@example.com");
      const token = createToken(owner._id.toString());

      const post = await Post.create({
        user: owner._id,
        title: "Owner post",
        content: "This post belongs to the owner.",
      });

      const response = await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(200);

      const deletedPost = await Post.findById(post._id);

      expect(deletedPost).not.toBeNull();
      expect(deletedPost?.deleted).toBe(true);
      expect(deletedPost?.deletedAt).toBeInstanceOf(Date);
    });

    it("returns 403 when a different user tries to delete", async () => {
      const owner = await createUser("owner@example.com");
      const otherUser = await createUser("other@example.com");
      const otherToken = createToken(otherUser._id.toString());

      const post = await Post.create({
        user: owner._id,
        title: "Private owner post",
        content: "Another user cannot delete this.",
      });

      const response = await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${otherToken}`);

      expect(response.status).toBe(403);

      const unchangedPost = await Post.findById(post._id);
      expect(unchangedPost?.deleted).toBe(false);
    });

    it("returns 404 when the post does not exist", async () => {
      const user = await createUser("user@example.com");
      const token = createToken(user._id.toString());
      const missingPostId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .delete(`/api/v1/posts/${missingPostId}`)
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(404);
    });

    it("excludes deleted posts from GET /api/v1/posts", async () => {
      const owner = await createUser("owner@example.com");
      const token = createToken(owner._id.toString());

      const post = await Post.create({
        user: owner._id,
        title: "Deleted post",
        content: "This should not appear in the post list.",
      });

      await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      const response = await request(app).get("/api/v1/posts");

      expect(response.status).toBe(200);

      const posts = getPostsFromResponse(response.body);
      const deletedPostWasReturned = posts.some(
        (item: any) => item._id?.toString() === post._id.toString(),
      );

      expect(deletedPostWasReturned).toBe(false);
    });

    it("returns 404 for a deleted post by ID", async () => {
      const owner = await createUser("owner@example.com");
      const token = createToken(owner._id.toString());

      const post = await Post.create({
        user: owner._id,
        title: "Deleted post",
        content: "This post should no longer be retrievable.",
      });

      await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      const response = await request(app).get(
        `/api/v1/posts/${post._id}`,
      );

      expect(response.status).toBe(404);
    });

    it("prevents updates to a deleted post", async () => {
      const owner = await createUser("owner@example.com");
      const token = createToken(owner._id.toString());

      const post = await Post.create({
        user: owner._id,
        title: "Original title",
        content: "Original content",
      });

      await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      const response = await request(app)
        .put(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          title: "Changed title",
          content: "Changed content",
        });

      expect(response.status).toBe(404);
    });

    it("returns 404 when deleting the same post twice", async () => {
      const owner = await createUser("owner@example.com");
      const token = createToken(owner._id.toString());

      const post = await Post.create({
        user: owner._id,
        title: "Delete once",
        content: "This post cannot be deleted twice.",
      });

      await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      const secondResponse = await request(app)
        .delete(`/api/v1/posts/${post._id}`)
        .set("Authorization", `Bearer ${token}`);

      expect(secondResponse.status).toBe(404);
    });
  });
});