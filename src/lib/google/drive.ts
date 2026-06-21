import { google } from "googleapis";
import { getGoogleAuth } from "./sheets";
import { Readable } from "stream";

export async function checkDriveStatus(): Promise<boolean> {
  const auth = getGoogleAuth();
  return !!auth;
}

/**
 * Creates a folder inside Google Drive, returns the folder ID
 */
export async function createFolderInDrive(
  folderName: string,
  parentFolderId?: string
): Promise<string> {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error("Google Service Account credentials are not configured.");
  }

  const drive = google.drive({ version: "v3", auth });
  const fileMetadata: any = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
  };

  if (parentFolderId) {
    fileMetadata.parents = [parentFolderId];
  }

  const file = await drive.files.create({
    requestBody: fileMetadata,
    fields: "id",
  });

  const folderId = file.data.id;
  if (!folderId) {
    throw new Error("Failed to create folder in Google Drive");
  }

  return folderId;
}

/**
 * Uploads a file (buffer or string) to a Google Drive folder, returns web view URL
 */
export async function uploadToDrive(
  fileName: string,
  mimeType: string,
  content: Buffer | string,
  folderId?: string
): Promise<{ fileId: string; webViewUrl: string }> {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error("Google Service Account credentials are not configured.");
  }

  const drive = google.drive({ version: "v3", auth });
  const fileMetadata: any = {
    name: fileName,
  };

  if (folderId) {
    fileMetadata.parents = [folderId];
  }

  // Convert buffer or string to readable stream
  const mediaStream = new Readable();
  mediaStream.push(content);
  mediaStream.push(null); // End of stream

  const file = await drive.files.create({
    requestBody: fileMetadata,
    media: {
      mimeType,
      body: mediaStream,
    },
    fields: "id, webViewLink, webContentLink",
  });

  const fileId = file.data.id;
  const webViewUrl = file.data.webViewLink;

  if (!fileId || !webViewUrl) {
    throw new Error("Failed to upload file to Google Drive");
  }

  // Make it readable to anyone with the link
  try {
    await drive.permissions.create({
      fileId: fileId,
      requestBody: {
        role: "reader",
        type: "anyone",
      },
    });
  } catch (permissionError) {
    console.error("Warning: Failed to set public permissions on uploaded file:", permissionError);
  }

  return { fileId, webViewUrl };
}
