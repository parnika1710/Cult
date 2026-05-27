import React, {useState} from 'react';
import {storage,db} from './firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export default function MediaUploadEngine({ currentFolder = "General" }) {
  const [file, setFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  // Handle local device file capturing from input element
  const handleFileSelection = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      setUploadStatus(`Selected Asset: ${e.target.files[0].name}`);
    }
  };

  // Execute the cloud pipe stream
  const handleUploadExecution = () => {
    if (!file) {
      setUploadStatus('Select an asset first.');
      return;
    }
    const activeDirectory = currentFolder || "General";

    setIsUploading(true);
    setUploadStatus('Assembling data chunks for cloud transfer...');

    // 1. Establish unique reference location in your storage bucket tree
    // Format: bts_vault/Folder_Name/17154212942_rehearsal.mp4
    const uniqueStoragePath = `gallery_vault/${currentFolder}/${Date.now()}_${file.name}`;
    const storageRef = ref(storage, uniqueStoragePath);
    
    // 2. Trigger the hardware-accelerated upload pipe
    const uploadTask = uploadBytesResumable(storageRef, file);

    // 3. Monitor data chunk lifecycle hooks
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        // Calculate dynamic streaming transfer percentage
        const trackPercentage = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setUploadProgress(Math.round(trackPercentage));
      },
      (error) => {
        console.error("Cloud storage pipeline broken:", error);
        setUploadStatus(`Ingestion Aborted: ${error.message}`);
        setIsUploading(false);
      },
      async () => {
        // 4. Ingestion complete! Extract the public access download link
        const permanentDownloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
        
        setUploadStatus('Syncing metadata ledger with Firestore indices...');

        try {
          // 5. Append file parameters to Firestore so our Gallery View component can read it
          await addDoc(collection(db, "gallery_vault"), {
            fileName: file.name,
            fileSize: file.size,
            fileType: file.type,
            downloadUrl: permanentDownloadUrl,
            folder: currentFolder,
            uploadedAt: serverTimestamp(),
          });

          setUploadStatus('Asset successfully locked into Vault! 🚀');
          setFile(null); // Evict handled file asset from memory hook
        } catch (dbError) {
          setUploadStatus(`Ledger Sync Index Error: ${dbError.message}`);
        } finally {
          setIsUploading(false);
          setUploadProgress(0);
        }
      }
    );
  };

  return (
    <div style={styles.uploadBox}>
      <p style={{ margin: '0 0 10px 0', fontSize: '0.85rem', color: '#a8a29e' }}>
        Add media to <span style={{ color: '#ead4c4', fontWeight: 'bold' }}>/{currentFolder}</span>:
      </p>
      
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <label style={styles.fileLabel}>
          Browse Device
          <input type="file" accept="image/*,video/*" onChange={handleFileSelection} disabled={isUploading} style={{ display: 'none' }} />
        </label>
        
        <button onClick={handleUploadExecution} disabled={!file || isUploading} style={styles.uploadBtn}>
          {isUploading ? `${uploadProgress}%` : 'Upload File'}
        </button>
      </div>
      {uploadStatus && <div style={styles.statusBox}>{uploadStatus}</div>}
    </div>
  );
}

const styles = {
  uploadBox: {
    backgroundColor: '#171717',
    padding: '15px',
    borderRadius: '8px',
    border: '1px solid #333',
    width: '100%',
    marginBottom: '20px'
  },
  fileLabel: {
    padding: '10px 15px',
    backgroundColor: '#262626',
    color: '#e7e5e4',
    borderRadius: '6px',
    border: '1px solid #444',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontFamily: "'Space Mono', monospace"
  },
  uploadBtn: {
    padding: '10px 15px',
    backgroundColor: '#064e3b',
    color: '#4ade80',
    border: '1px solid #4ade80',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.85rem',
    fontFamily: "'Space Mono', monospace"
  },
  statusBox: {
    fontSize: '0.75rem',
    color: '#78716c',
    marginTop: '10px',
    fontStyle: 'italic'
  }
};