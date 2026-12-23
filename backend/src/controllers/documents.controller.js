const { requireSupabase } = require("../config/supabase");
const { sendSuccess, sendError } = require("../utils/response");
const { sanitizeText } = require("../utils/validators");
const { logAdminActivity } = require("../services/activity.service");

const ALLOWED_DOC_STATUSES = ["Pending Review", "Active", "Archived"];

const listDocuments = async (req, res, next) => {
  try {
    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("compliance_documents")
      .select("*")
      .order("uploaded_at", { ascending: false });

    if (error) {
      return sendError(res, 500, "Failed to load compliance documents");
    }

    return sendSuccess(res, 200, "Compliance documents loaded", data || []);
  } catch (err) {
    return next(err);
  }
};

const createDocument = async (req, res, next) => {
  try {
    const documentName = sanitizeText(req.body?.documentName, 180);
    const documentCategory = sanitizeText(req.body?.documentCategory, 100);
    const storagePath = sanitizeText(req.body?.storagePath || "", 300);
    const documentStatus =
      sanitizeText(req.body?.documentStatus, 40) || "Pending Review";

    if (
      !documentName ||
      !documentCategory ||
      !ALLOWED_DOC_STATUSES.includes(documentStatus)
    ) {
      return sendError(
        res,
        400,
        "Valid documentName, documentCategory, and documentStatus are required."
      );
    }

    const { supabaseAdmin } = requireSupabase();
    const { data, error } = await supabaseAdmin
      .from("compliance_documents")
      .insert({
        document_name: documentName,
        document_category: documentCategory,
        storage_path: storagePath,
        document_status: documentStatus,
        uploaded_by: req.admin.email,
      })
      .select("*")
      .single();

    if (error) {
      return sendError(res, 500, "Failed to save compliance document");
    }

    await logAdminActivity({
      actorEmail: req.admin.email,
      action: "Added compliance document",
      module: "Compliance Documents",
      details: `${documentName} (${documentCategory})`,
    });

    return sendSuccess(res, 201, "Compliance document saved", data);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listDocuments,
  createDocument,
};
