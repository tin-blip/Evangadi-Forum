import express from "express";
import authRoutes from "./auth/routes/auth.routes.js";


import userRoutes from "./users/routes/user.routes.js"; // adjust path to match your folder

import questionRoutes from "../api/question/routes/question.routes.js";
import answersRoutes from "./answer/routes/answer.routes.js";
import ragRoutes from "./rag/routes/rag.routes.js";

export const mainRouter = express.Router();
// Authentication routes
//api/auth
mainRouter.use("/auth", authRoutes);


// Questions routes
//api/auth
mainRouter.use("/questions", questionRoutes);

// /api/answers
mainRouter.use("/answers", answersRoutes);


// /api/rag
mainRouter.use("/rag", ragRoutes);

// /api/users
mainRouter.use("/users", userRoutes);
