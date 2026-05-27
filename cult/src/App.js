import React, { useState, useEffect } from 'react';
import { auth } from './firebase'; 
import { signInWithEmailAndPassword, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from "firebase/auth";
import { db } from './firebase';
import { collection, addDoc, serverTimestamp, onSnapshot, doc, setDoc, query, orderBy } from "firebase/firestore";
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import MediaUpload from './MediaUpload';

function App() {
  // --- CORE SYSTEM & ATTENDANCE STATE HOOKS ---
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("Not Reported");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [attendanceList, setAttendanceList] = useState([]);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [gateKeeper, setGateKeeper] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [activeTab, setActiveTab] = useState('attendance');
  const [docPasscode, setDocPasscode] = useState("");
  const [unlockedDocId, setUnlockedDocId] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [newFolderName, setNewFolderName] = useState("");
  const [newDocName, setNewDocName] = useState("");
  const [newFileUrl, setNewFileUrl] = useState("");
  const [newCustomPasscode, setNewCustomPasscode] = useState("");
  const [cloudDocuments, setCloudDocuments] = useState([]);
  const [hallStatus, setHallStatus] = useState({isOpen: false, updatedBy: "System", updatedAt: null});

  // --- GALLERY VAULT STATE HOOKS ---
  const [galleryItems, setGalleryItems] = useState([]);
  const [folders, setFolders] = useState(['General']);
  const [selectedGalFolder, setSelectedGalFolder] = useState('General');
  const [newGalFoldername, setNewGalFolderName] = useState('');

  const SECRET_CODE = "karandak";

  // --- DATE & TIME BLUEPRINTS ---
  const getTomorrowDbString = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const offset = tomorrow.getTimezoneOffset();
    const adjustedDate = new Date(tomorrow.getTime() - (offset * 60 * 1000));
    return adjustedDate.toISOString().split('T')[0];
  };

  const [selectedDate, setSelectedDate] = useState(new Date());

  const formatDbDateString = (dateObj) => {
    if (!dateObj) return "";
    const offset = dateObj.getTimezoneOffset();
    const adjustedDate = new Date(dateObj.getTime() - (offset * 60 * 1000));
    return adjustedDate.toISOString().split('T')[0];
  };

  const getTomorrowFormattedDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
  };

  // --- REAL-TIME LIFECYCLE LISTENERS ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);
  
  useEffect(() => {
    if (user && user.email === "parikul1710@gmail.com") {
      const q = collection(db, "attendance");
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setAttendanceList(list);
      });
      return () => unsubscribe();
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const q = collection(db, "club_docs");
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const docslist = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setCloudDocuments(docslist);
      });
      return () => unsubscribe();
    }
  }, [user]);

  useEffect(()=> {
    if(!unlockedDocId || timeLeft <= 0) return;

    const intervalId = setInterval(() => {
      setTimeLeft(prevTime => prevTime - 1);
    }, 1000);

    if(timeLeft===0){
      setUnlockedDocId(null);
      setDocPasscode("");
    }

    return() => clearInterval(intervalId);
  }, [unlockedDocId, timeLeft]);

  useEffect(() =>{
    if(!user) return;

    const unsubscribe = onSnapshot(doc(db, "hall_status", "status"), (docSnap)=> {
      if(docSnap.exists()) {
        setHallStatus(docSnap.data());
      } else{
        setHallStatus({isOpen: false, updatedBy: "None", updatedAt: null});
      }
    });
    return() => unsubscribe();
  }, [user]);

  // Real-Time Observer Listener for Gallery Assets
  useEffect(() => {
    if(!user) return;

    const galleryQuery = query(
      collection(db, "gallery_vault"), 
      orderBy("uploadedAt", "desc")
    );

    const unsubscribe = onSnapshot(galleryQuery, (snapshot) => {
      const records = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setGalleryItems(records);

      // Auto-populate custom dynamic folders from server data strings
      const dynamicFolders = ['General', 'BTS'];
      records.forEach(item => {
        if (item.folder && !dynamicFolders.includes(item.folder)) {
          dynamicFolders.push(item.folder);
        }
      });
      setFolders(dynamicFolders);
    });
    return () => unsubscribe();
  }, [user]);

  // --- OPERATION LOGIC CORE HANDLERS ---
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleLogin = async () => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      alert("Error: " + error.message);
    }  
  };

  const handleSignUp = async () => {
    if (password.length < 6) {
      alert("Password must be at least 6 characters!");
      return;
    }
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      alert("Account Created. Welcome to the Cult!!");
      setIsSigningUp(false);
      setIsVerified(false);
    } catch (error) {
      alert("Account Creation Error: " + error.message);
    }  
  };

  const handleLogout = () => signOut(auth);

  const chkGateKeeper = () => {
    if (gateKeeper === SECRET_CODE) {
      setIsVerified(true);
    } else {
      alert("Incorrect Club Code!! Access Denied.");
    }
  };

  const handleVipraUpload = async () => {
    if(!newFolderName || !newDocName || !newCustomPasscode){
      alert("Please fill all fields.");
      return;
    }
    try{
      await addDoc(collection(db, "club_docs"),{
        folderName: newFolderName,
        docName: newDocName,
        fileUrl: newFileUrl.trim(),
        passcode: newCustomPasscode,
        uploadedAt: serverTimestamp()
      });
      alert(`Document "${newDocName}" uploaded to folder: ${newFolderName}`);
      setNewDocName("");
      setNewFileUrl("");
      setNewCustomPasscode("");
    } catch(error){
      alert("Database rejection: " + error.message);
    }
  };

  const handleHallStatus = async (newStatus) => {
    setLoading(true);
    try{
      const person = user.email ? user.email.split('@')[0] : "Anonymous";
      const docRef = doc(db, "hall_status", "status");
      await setDoc(docRef, {
        isOpen: newStatus,
        updatedBy: person,
        updatedAt: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})
      }, {merge:true});
    } catch (error) {
      alert("Status update failed: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAttendance = async () => {
    if (status === "Not Reported") {
      alert("Please select In or Out first!");
      return;
    }
    setLoading(true);
    try {
      await addDoc(collection(db, "attendance"), {
        email: user.email,
        status: status,
        message: message,
        targetDate: getTomorrowDbString(),
        timestamp: serverTimestamp(),
      });
      alert(`Attendance recorded successfully for ${getTomorrowDbString()}!`);
      setMessage("");
    } catch (error) {
      alert("Failed to send: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- FOLDER GENERATION ROUTINE ---
  const handleCreateDirectoryFolder = (e) => {
    e.preventDefault();
    const cleanDirectoryName = newGalFoldername.trim();
  
    if (!cleanDirectoryName) return;

    if (!folders.includes(cleanDirectoryName)) {
      setFolders([...folders, cleanDirectoryName]);
    }
    setSelectedGalFolder(cleanDirectoryName);
    setNewGalFolderName('');
  };

  // Fast client-side filtering matching state
  const filteredActiveMediaItems = galleryItems.filter(item => item.folder === selectedGalFolder);

  // --- INITIAL RENDERING GATES (NOT LOGGED IN) ---
  if (!user) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h1 style={styles.title}>CULT PORTAL</h1>
          {!isSigningUp ? (
            <>
              <p style={styles.subtitle}>Login</p>
              <input type="email" placeholder="Email" style={styles.input} onChange={(e) => setEmail(e.target.value)} />
              <input type="password" placeholder="Password" style={styles.input} onChange={(e) => setPassword(e.target.value)} />
              <button onClick={handleLogin} style={styles.submitBtn}>ENTER PORTAL</button>
              <p onClick={() => setIsSigningUp(true)} style={{ cursor: 'pointer', fontSize: '0.8rem', marginTop: '15px', color: '#78716c' }}>
                New Member? Join the Cult..
              </p>
            </>
          ) : (
            <>
              {!isVerified ? (
                <>
                  <p style={styles.subtitle}>Enter Secret Club Code</p>
                  <input type='text' placeholder='Secret Code' style={styles.input} onChange={(e) => setGateKeeper(e.target.value)} />
                  <button onClick={chkGateKeeper} style={styles.submitBtn}>VERIFY ACCESS</button>
                  <p onClick={() => setIsSigningUp(false)} style={{ cursor: 'pointer', fontSize: '0.8rem', marginTop: '15px', color: '#78716c' }}>
                    Back to Login
                  </p>
                </>
              ) : (
                <>
                  <p style={styles.subtitle}>Access Granted. Enter your Details</p>
                  <input type="email" placeholder="Email" style={styles.input} onChange={(e) => setEmail(e.target.value)} />
                  <input type="password" placeholder="Password" style={styles.input} onChange={(e) => setPassword(e.target.value)} />
                  <button onClick={handleSignUp} style={styles.submitBtn}>CREATE ACCOUNT</button>
                  <p onClick={() => setIsSigningUp(false)} style={{ cursor: 'pointer', fontSize: '0.8rem', marginTop: '15px', color: '#78716c' }}>
                    Back to Login
                  </p>
                </>
              )}             
            </>           
          )}
        </div>
      </div>
    );
  }

  // --- MAIN APPLICATION CANVAS WORKSPACE ---
  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#1c1917' }}>
      <style>{`
        .react-calendar { background-color: #171717 !important; border: none !important; font-family: 'Space Mono', monospace !important; color: #e7e5e4 !important; width: 100% !important; }
        .react-calendar__navigation button { color: #ead4c4 !important; min-width: 44px !important; background: none !important; font-size: 1rem !important; }
        .react-calendar__navigation button:enabled:hover { background-color: #262626 !important; }
        .react-calendar__month-view__weekdays { color: #78716c !important; text-transform: uppercase !important; font-size: 0.75rem !important; font-weight: bold !important; }
        .react-calendar__tile { color: #e7e5e4 !important; background: none !important; padding: 12px 0px !important; }
        .react-calendar__tile:enabled:hover { background-color: #262626 !important; border-radius: 4px !important; }
        .react-calendar__tile--now { background-color: #2d2a27 !important; border-radius: 4px !important; font-weight: bold !important; color: #ead4c4 !important; }
        .react-calendar__tile--active { background-color: #064e3b !important; color: #4ade80 !important; border-radius: 4px !important; font-weight: bold !important; }
        .react-calendar__month-view__days__day--neighboringMonth { color: #44403c !important; }
      `}</style>
      
      {/* 1. SIDEPANEL NAVIGATION MENU */}
      <nav style={styles.sidebar}>
        <h2 style={{ fontFamily: "'Pacifico', cursive", color: '#e7e5e4', fontSize: '1.5rem', marginBottom: '40px', textAlign: 'center' }}>
          Cult Portal
        </h2>
        <div onClick={() => setActiveTab('attendance')} style={{ ...styles.navItem, backgroundColor: activeTab === 'attendance' ? '#262626' : 'transparent', color: activeTab === 'attendance' ? '#e7e5e4' : '#78716c' }}>
          📋 ATTENDANCE
        </div>
        <div onClick={() => setActiveTab('docs')} style={{ ...styles.navItem, backgroundColor: activeTab === 'docs' ? '#262626' : 'transparent', color: activeTab === 'docs' ? '#e7e5e4' : '#78716c' }}>
          🔒 Documents Directory
        </div>
        <div onClick={() => setActiveTab('gallery')} style={{ ...styles.navItem, backgroundColor: activeTab === 'gallery' ? '#262626' : 'transparent', color: activeTab === 'gallery' ? '#e7e5e4' : '#78716c' }}>
          🖼️ Gallery Vault
        </div>
      </nav>

      {/* 2. DYNAMIC WORKSPACE WINDOW */}
      <div style={styles.mainContentWindow}>
        <button onClick={handleLogout} style={styles.logoutBtn}>➜ LOGOUT</button>
        
        <header style={styles.header}>
          <h1 style={styles.title}>Welcome</h1>
          <p style={styles.subtitle}>{user.email}</p>
        </header>

        {/* HALL SLIDER CONTROLLER CONTAINER */}
        <div style={{ backgroundColor: '#262626', padding: '25px 20px', borderRadius: '12px', border: '1px solid #333', width: '100%', maxWidth: '400px', marginBottom: '25px', textAlign: 'center', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}>
          <div style={{ backgroundColor: hallStatus.isOpen ? '#064e3b' : '#4c0519', border: hallStatus.isOpen ? '1px solid #4ade80' : '1px solid #f87171', padding: '12px', borderRadius: '6px', fontSize: '1.2rem', fontWeight: 'bold', color: 'white', letterSpacing: '0.05em', marginBottom: '20px' }}>
            {hallStatus.isOpen ? "🔓 HALL IS OPEN" : "🔒 LOCKED"}
          </div>
          <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', margin:'15px 0'}}>
            <div onClick={() => {if(!loading) handleHallStatus(!hallStatus.isOpen);}} style={{ width: '72px', height: '38px', backgroundColor: hallStatus.isOpen ? '#4ade80' : '#6a2f2f', borderRadius: '20px', padding: '4px', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: hallStatus.isOpen ? 'flex-end' : 'flex-start', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.5)', opacity: loading ? 0.6 : 1 }}>
                { hallStatus.isOpen && <span style={{ fontFamily: "'Space Mono', monospace", color: '#f87171', fontSize: '0.8rem', paddingRight: '16px', userSelect: 'none'}}>OFF</span> }
                <div style={{ width: '30px', height: '30px', backgroundColor: '#ffffff', borderRadius: '50%', boxShadow: '0 2px 4px rgba(0,0,0,0.4)', order: hallStatus.isOpen ? 2 : 0 }} />
                { !hallStatus.isOpen && <span style={{ fontFamily: "'Space Mono', monospace", color: '#4ade80', fontSize: '0.8rem', paddingLeft: '16px', userSelect: 'none'}}>ON</span> }
            </div>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#78716c', marginTop: '15px', fontStyle: 'italic', fontFamily: "'Space Mono', monospace" }}>
            Last updated at: {hallStatus.updatedAt || "N/A"} by [{hallStatus.updatedBy}]
          </div>
        </div>
        
        {/* --- ROUTE 1: ATTENDANCE BLOCK CHANNEL --- */}
        {activeTab === 'attendance' && (
          <>
            <main style={styles.card}>
              <h2 style={styles.question}>
                📋 Attendance Report for <br />
                <span style={{ color: '#ead4c4', fontFamily: "'Space Mono', monospace", fontSize: '1.15rem', display: 'inline-block', marginTop: '5px' }}>
                  {getTomorrowFormattedDate()}
                </span>
              </h2>
              <div style={styles.buttonGroup}>
                <button onClick={() => setStatus("In")} style={{ ...styles.button, backgroundColor: status === "In" ? "#064e3b" : "#2d2a27" }}>YES, I'M IN</button>
                <button onClick={() => setStatus("Out")} style={{ ...styles.button, backgroundColor: status === "Out" ? "#4c0519" : "#2d2a27" }}>NO, CAN'T MAKE IT</button>
              </div>
              <textarea placeholder="Notes for the President..." value={message} onChange={(e) => setMessage(e.target.value)} style={styles.textarea} />
              <button onClick={handleSubmitAttendance} style={{ ...styles.submitBtn, opacity: loading ? 0.5 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}>
                {loading ? "Sending..." : "SUBMIT REPORT"}
              </button>
            </main>

            {user.email === "parikul1710@gmail.com" && (
              <div style={{...styles.adminSection, maxWidth: '450px', width:'100%', marginTop:'25px'}}>
                <h3 style={{ color: '#e7e5e4', borderBottom: '1px solid #444', paddingBottom: '10px', marginTop: 0, fontSize: '1rem', fontFamily: "'Space Mono', monospace", letterSpacing: '0.05em' }}>President's Live Feed</h3>
                <div style={{ margin: '20px 0', display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <div className="cult-theme-calendar-wrapper" style={{ width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid #333' }}>
                    <Calendar onChange={setSelectedDate} value={selectedDate} />
                  </div>
                </div>
                <div style={{ backgroundColor: '#171717', padding: '15px', borderRadius: '6px', border: '1px solid #262626' }}>
                  <div style={{ fontSize: '0.75rem', color: '#78716c', fontWeight: 'bold', fontFamily: "'Space Mono', monospace", marginBottom: '12px' }}>
                    📋 REHEARSAL LOGS FOR: <span style={{ color: '#ead4c4' }}>{formatDbDateString(selectedDate)}</span>
                  </div>
                  <div style={{maxHeight: '180px', overflowY: 'auto', paddingRight: '5px'}}>
                    {attendanceList.filter(report => report.targetDate === formatDbDateString(selectedDate)).length === 0 ? (
                      <p style={{ color: '#78716c', fontSize: '0.8rem', fontStyle: 'italic', textAlign: 'center', margin: '15px 0' }}>No attendance logs recorded for this calendar node.</p>
                    ) : (
                      attendanceList.filter(report => report.targetDate === formatDbDateString(selectedDate)).map((report) => (
                        <div key={report.id} style={{ padding: '8px', borderBottom: '1px solid #333', fontSize: '0.8rem' }}>
                          <span style={{ color: report.status === 'In' ? '#4ade80' : '#f87171', fontWeight: 'bold' }}>{report.email ? report.email.split('@')[0] : 'Anonymous'}</span>
                          <span style={{ color: '#e7e5e4', marginLeft: '10px' }}>is <span style={{ textTransform: 'uppercase' }}>{report.status}</span></span>
                          {report.message && <p style={{ margin: '4px 0 0 0', color: '#a3a3a3', fontStyle: 'italic' }}>"{report.message}"</p>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* --- ROUTE 2: THE SECURE PASSPHRASE SYSTEM DOCUMENT DIRECTORY --- */}
        {activeTab === 'docs' && (
          <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px'}}>
            {user.email === "parikul1710@gmail.com" ? (
              <div style={styles.card}>
                <h2 style={styles.question}>Vipra's Document Control</h2>
                <p style={{color: '#78716c', fontSize: '0.8rem', marginBottom: '20px'}}>Add files here.</p>
                <input type="text" placeholder="Folder Name" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} style={styles.input} />
                <input type="text" placeholder="Document Name" value={newDocName} onChange={(e) => setNewDocName(e.target.value)} style={styles.input} />
                <input type="text" placeholder="File URL / Cloud Link" value={newFileUrl} onChange={(e) => setNewFileUrl(e.target.value)} style={styles.input} />
                <input type="text" placeholder="Assign Custom Passcode" value={newCustomPasscode} onChange={(e) => setNewCustomPasscode(e.target.value)} style={styles.input} />
                <button onClick={handleVipraUpload} style={{...styles.submitBtn, backgroundColor: '#064e3b', color: '#e7e5e4'}}>🚀 DEPLOY SECURE ASSET</button>
                <hr style={{ border: '0', borderTop: '1px solid #333', margin: '25px 0' }} />
                <h3 style={{ fontSize: '0.9rem', color: '#e7e5e4', textAlign: 'left', margin: '0 0 10px 0' }}>Active Cloud Inventories:</h3>
                {cloudDocuments.length === 0 ? ( <p style={{ color: '#78716c', fontSize: '0.8rem' }}>No documents uploaded yet.</p> ) : (
                  <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                    {cloudDocuments.map(item => (
                      <div key={item.id} style={{ textAlign: 'left', backgroundColor: '#171717', padding: '10px', borderRadius: '6px', marginBottom: '8px', border: '1px solid #333' }}>
                        <div style={{ fontSize: '0.75rem', color: '#78716c' }}>📁 {item.folderName}</div>
                        <div style={{ fontSize: '0.85rem', color: '#e7e5e4', display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                          <span>📄 {item.docName}</span>
                          <span style={{ color: '#4ade80' }}>🔑 Code: {item.passcode}</span>
                        </div>
                        <a href={item.fileUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-block', fontSize: '0.75rem', color: '#78716c', marginTop: '6px' }}>➜ Open Master Link</a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div style={styles.card}>
                <h2 style={styles.question}>Member Directory</h2>
                {cloudDocuments.length === 0 ? ( <p style={{color: '#78716c', fontSize: '0.85rem'}}>No Documents found.</p> ) : (
                  <>
                    {cloudDocuments.map(item => {
                      const isThisDocUnlocked = unlockedDocId === item.id;
                      return (
                        <div key={item.id} style={{marginBottom:'25px' , width: '100%'}}>
                          <div style={{ textAlign: 'left', backgroundColor: '#171717', padding: '15px', borderRadius: '6px', border: '1px solid #333', marginBottom: '10px' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#e7e5e4' }}>📁 {item.folderName} /</span>
                            <p style={{ margin: '10px 0 0 15px', fontSize: '0.85rem', color: '#a3a3a3', display: 'flex', justifyContent: 'space-between' }}>
                              <span>📄 {item.docName}</span>
                              <span style={{ color: isThisDocUnlocked ? '#4ade80' : '#f59e0b', fontSize: '0.75rem' }}>{isThisDocUnlocked ? '▼ UNLOCKED' : '▼ LOCKED'}</span>
                            </p>
                          </div>
                          {!isThisDocUnlocked ? (
                            <div style={{ padding: '0 5px'}}>
                              <input type='password' placeholder='Enter Handshake Passcode' onChange={(e) => setDocPasscode(e.target.value)} style={styles.input}/>
                              <button onClick={() => {
                                if(docPasscode === item.passcode){
                                  setUnlockedDocId(item.id);
                                  setTimeLeft(300);
                                  setTimeout(() => { setUnlockedDocId(null); setDocPasscode(""); }, 300000);
                                } else { alert("Incorrect Passcode. Ask Vipra again."); }
                              }} style={styles.submitBtn}>VERIFY</button>
                            </div>
                          ) : (
                            <div style={{ border: '2px solid #064e3b', padding: '20px', borderRadius: '8px', backgroundColor: '#171717', textAlign: 'center' }}>
                              <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '1.5rem', color: '#ef4444', fontWeight: 'bold', marginBottom: '10px' }}>T-MINUS: {formatTime(timeLeft)}</div>
                              <a href={item.fileUrl} target="_blank" rel="noreferrer" style={{ display: 'block', textDecoration: 'none', backgroundColor: '#064e3b', color: '#e7e5e4', padding: '12px', borderRadius: '6px', fontWeight: 'bold', fontSize: '0.9rem' }}>📄 Click to Open</a>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* --- ROUTE 3: THE ALL-ACCESS DYNAMIC MULTIMEDIA VAULT --- */}
        {activeTab === 'gallery' && (
          <div style={{ ...styles.card, maxWidth: '650px' }}>
            <h2 style={styles.question}>🎬 Multimedia Gallery Vault</h2>
            
            {/* Create Directory Form Row */}
            <form onSubmit={handleCreateDirectoryFolder} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <input 
                type="text" 
                placeholder="Create a new folder... (e.g. Firodia 2026)" 
                value={newGalFoldername} 
                onChange={(e) => setNewGalFolderName(e.target.value)} 
                style={{ ...styles.input, marginBottom: 0 }} 
              />
              <button type="submit" style={{ ...styles.submitBtn, marginTop: 0, width: 'auto', whiteSpace: 'nowrap', padding: '0 20px' }}>+ Folder</button>
            </form>

            {/* Folder Selection Menu tabs */}
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '10px', marginBottom: '20px', borderBottom: '1px solid #333' }}>
              {folders.map(folderName => (
                <button 
                  key={folderName} 
                  onClick={() => setSelectedGalFolder(folderName)} 
                  style={{ fontFamily: "'Space Mono', monospace", padding: '8px 14px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap', backgroundColor: selectedGalFolder === folderName ? '#064e3b' : '#171717', color: selectedGalFolder === folderName ? '#4ade80' : '#78716c', border: selectedGalFolder === folderName ? '1px solid #4ade80' : '1px solid #333' }}
                >
                  📁 {folderName}
                </button>
              ))}
            </div>

            {/* External Upload Component Bridge */}
            <MediaUpload currentFolder={selectedGalFolder} />

            {/* Live Media Ingestion Mesh Canvas */}
            <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: '0.9rem', color: '#e7e5e4', textAlign: 'left', margin: '10px 0' }}>Assets Inside /{selectedGalFolder}</h3>
            {filteredActiveMediaItems.length === 0 ? (
              <p style={{ color: '#78716c', fontSize: '0.8rem', fontStyle: 'italic', margin: '20px 0' }}>No pictures or videos committed to this directory view node yet.</p>
            ) : (
              <div style={styles.galleryGrid}>
                {filteredActiveMediaItems.map(item => (
                  <div key={item.id} style={{ backgroundColor: '#171717', border: '1px solid #333', borderRadius: '6px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ width: '100%', height: '110px', backgroundColor: '#0c0a09', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {item.fileType && item.fileType.startsWith('video/') ? (
                        <video src={item.downloadUrl} controls style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                      ) : (
                        <img src={item.downloadUrl} alt={item.fileName} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                      )}
                    </div>
                    <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: '0.75rem', color: '#e7e5e4', wordBreak: 'break-all', textAlign: 'left' }} title={item.fileName}>
                        {item.fileName.length > 18 ? `${item.fileName.substring(0, 16)}...` : item.fileName}
                      </span>
                      <a href={item.downloadUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.7rem', color: '#78716c', textDecoration: 'none' }}>➜ Source URL</a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

// --- DESIGN TOKENS LABELS STYLE REPOSITORY ---
const styles = {
  container: { backgroundColor: '#1c1917', color: '#e7e5e4', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: "'Montserrat', sans-serif", padding: '20px' },
  sidebar: { width: '240px', backgroundColor: '#171717', borderRight: '1px solid #262626', padding: '30px 15px', display: 'flex', flexDirection: 'column', gap: '5px' },
  navItem: { padding: '12px 20px', borderRadius: '6px', cursor: 'pointer', fontFamily: "'Space Mono', monospace", fontSize: '0.85rem', letterSpacing: '0.05em', transition: 'all 0.2s ease' },
  mainContentWindow: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px', position: 'relative' },
  card: { backgroundColor: '#262626', padding: '40px', borderRadius: '12px', textAlign: 'center', maxWidth: '400px', width: '100%', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' },
  title: { fontSize: '2.5rem', fontFamily: "'Montserrat', sans-serif", color: '#ead4c4', margin: 0 },
  subtitle: { fontFamily: "'Montserrat', sans-serif", color: '#78716c', marginBottom: '20px', marginTop: '5px' },
  question: { fontFamily: "'Montserrat', sans-serif", fontSize: '1.1rem', color: '#e7e5e4', marginBottom: '20px', fontWeight: '500' },
  input: { fontFamily: "'Space Mono', monospace", width: '100%', marginBottom: '15px', padding: '12px', backgroundColor: '#171717', border: '1px solid #444', color: '#e7e5e4', borderRadius: '6px' },
  submitBtn: { fontFamily: "'Montserrat', sans-serif", marginTop: '10px', width: '100%', padding: '15px', backgroundColor: '#e7e5e4', color: '#1c1917', border: 'none', borderRadius: '6px', fontWeight: 'bold', letterSpacing: '0.05em' },
  logoutBtn: { position: 'absolute', top: '20px', right: '40px', background: 'none', color: '#78716c', border: 'none', cursor: 'pointer', fontSize: '0.8rem', fontFamily: "'Space Mono', monospace" },
  header: { textAlign: 'center', marginBottom: '30px' },
  buttonGroup: { display: 'flex', flexDirection: 'column', gap: '10px' },
  button: { fontFamily: "'Space Mono', monospace", padding: '14px', border: '1px solid #444', color: 'white', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', transition: 'all 0.2s ease' },
  textarea: { fontFamily: "'Montserrat', sans-serif", width: '100%', marginTop: '15px', padding: '12px', backgroundColor: '#171717', border: '1px solid #444', color: '#e7e5e4', borderRadius: '6px', minHeight: '80px', resize: 'none' },
  adminSection: { marginTop: '30px', width: '100%', maxWidth: '400px', textAlign: 'left', padding: '20px', backgroundColor: '#262626', borderRadius: '12px', borderLeft: '4px solid #064e3b' },
  galleryGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '15px', maxHeight: '400px', overflowY: 'auto', paddingRight: '5px' }
};

export default App;