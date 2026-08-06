import type { Request, Response } from "express";
import Post from "../models/Post";
import type { AuthRequest } from "../middleware/auth.middleware";

export const createPost = async (
  req: AuthRequest,
  res: Response
): Promise<Response> => {
  try {
    const { title, content, image } = req.body;

    if (!req.user?.id) {
      return res.status(401).json({
        message: "Not authorized",
      });
    }

    if (!title || !content) {
      return res.status(400).json({
        message: "Title and content are required",
      });
    }

    const post = await Post.create({
      user: req.user.id,
      title,
      content,
      image: image ?? "",
    });

    return res.status(201).json({
      post,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Server Error",
    });
  }
};

export const getPosts = async (
  req: Request,
  res: Response
): Promise<Response> => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);
    const currentPage = Number.isNaN(page) || page < 1 ? 1 : page;
    const pageSize = Number.isNaN(limit) || limit < 1 ? 10 : limit;

    const totalPosts = await Post.countDocuments({ deleted: { $ne: true } });
    const totalPages = Math.ceil(totalPosts / pageSize);

    const posts = await Post.find({ deleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize)
      .populate("user", "email firstName lastName role company");

    return res.status(200).json({
      posts,
      meta: {
        totalPosts,
        totalPages,
        currentPage,
        pageSize,
      },
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Server Error",
    });
  }
};

export const getPost = async (
  req: Request,
  res: Response
): Promise<Response> => {
  try {
    const { id } = req.params;

    const post = await Post.findById(id).populate(
      "user",
      "email firstName lastName role company"
    );

    if (!post || post.deleted) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    return res.status(200).json({
      post,
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Server Error",
    });
  }
};
export const getPostById = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    try {
      const post = await Post.findById(req.params.id).populate(
        "user",
        "firstName lastName role company"
      );
  
      if (!post || post.deleted) {
        res.status(404).json({
          message: "Post not found",
        });
        return;
      }
  
      res.status(200).json({
        post,
      });
    } catch (error) {
      console.error(error);
  
      res.status(500).json({
        message: "Server Error",
      });
    }
  };

  export const updatePost = async (
    req: AuthRequest,
    res: Response
  ): Promise<void> => {
    try {
      const post = await Post.findById(req.params.id);
  
      if (!post) {
        res.status(404).json({
          message: "Post not found",
        });
        return;
      }

      if (post.deleted) {
        res.status(404).json({
          message: "Post not found",
        });
        return;
      }
  
      if (post.user.toString() !== req.user?.id) {
        res.status(403).json({
          message: "Not authorized to update this post",
        });
        return;
      }
  
      const { title, content, image } = req.body;
  
      if (title !== undefined) post.title = title;
      if (content !== undefined) post.content = content;
      if (image !== undefined) post.image = image;
  
      const updatedPost = await post.save();
  
      res.status(200).json({
        post: updatedPost,
      });
    } catch (error) {
      console.error(error);
  
      res.status(500).json({
        message: "Server Error",
      });
    }
  };

  export const deletePost = async (
    req: AuthRequest,
    res: Response
  ): Promise<void> => {
    try {
        const post = await Post.findOne({
            _id: req.params.id,
            deleted: false,
          });  
      if (!post) {
        res.status(404).json({
          message: "Post not found",
        });
        return;
      }
  
      if (post.user.toString() !== req.user?.id) {
        res.status(403).json({
          message: "Not authorized to delete this post",
        });
        return;
      }

      // soft-delete
      post.deleted = true;
      post.deletedAt = new Date();
      await post.save();

      res.status(200).json({
        message: "Post deleted",
      });
    } catch (error) {
      console.error(error);
  
      res.status(500).json({
        message: "Server Error",
      });
    }
  };