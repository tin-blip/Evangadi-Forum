import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./contexts/AuthContext";

import Layout from "./components/Layout/Layout";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute";

import Auth from "./pages/Auth/Auth";
import Landing from "./pages/Landing/Landing";

import Dashboard from "./pages/Dashboard/Dashboard";
import PostQuestion from "./pages/PostQuestion/PostQuestion";
import QuestionDetail from "./pages/QuestionDetail/QuestionDetail";
import MyQuestions from "./pages/MyQuestions/MyQuestions";
import RagDocuments from "./pages/RagDocuments/RagDocuments";

function App() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<Auth />} />

          {/* Protected Routes */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />

            {/* New Question Form */}
            <Route path="/questions/ask" element={<PostQuestion />} />

            {/* Alternative New Question URL */}
            <Route path="/questions/new" element={<PostQuestion />} />

            {/* Question Details */}
            <Route
              path="/questions/:questionHash"
              element={<QuestionDetail />}
            />

            {/* My Questions */}
            <Route path="/my-questions" element={<MyQuestions />} />

            {/* RAG Documents */}
          <Route path="/rag-documents" element={<RagDocuments />} />
          </Route>

          {/* Catch-all Route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
export default App;
