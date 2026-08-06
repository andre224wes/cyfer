import cors from "cors";
import express, { type Request, type Response } from "express";
import helmet from "helmet";

import authRoutes from "./routes/authRoutes";
import postRoutes from "./routes/postRoutes";

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/posts", postRoutes);

app.get("/api/v1/health", (_request: Request, response: Response) => {
  response.status(200).json({
    success: true,
    message: "Cyfer API is running.",
    timestamp: new Date().toISOString(),
  });
});

export default app;