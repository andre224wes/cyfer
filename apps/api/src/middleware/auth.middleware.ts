import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
  user?: {
    id: string;
  };
}

export const protect = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Response | void => {
    try {
      const authHeader = req.headers.authorization;
  
      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({
          message: "Not authorized",
        });
      }
  
      const token = authHeader.split(" ")[1];
  
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET as string
      ) as { id: string };
  
      req.user = {
        id: decoded.id,
      };
  
      next();
    } catch {
      return res.status(401).json({
        message: "Token invalid",
      });
    }
  };





