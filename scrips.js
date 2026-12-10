
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
    getFirestore,
    collection,
    doc,
    writeBatch,
    serverTimestamp,
    getDocs,
    query,
    where,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


// ======================================
// 1. Firebase Configuration
// ======================================

const firebaseConfig = {
    apiKey: "AIzaSyDUhT7y5h5NDNxO5jcEBl26CwO2JsaQnbI",
    authDomain: "lostsomething-ccb12.firebaseapp.com",
    projectId: "lostsomething-ccb12",
    storageBucket: "lostsomething-ccb12.firebasestorage.app",
    messagingSenderId: "554880106482",
    appId: "1:554880106482:web:07540911aab67d21b9b56b",
    measurementId: "G-W85E7TB8NK"
};


// ======================================
// 2. Initialize Firebase
// ======================================

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();


// ======================================
// 3. Cloudinary Configuration
// ======================================

const CLOUDINARY_CLOUD_NAME = "i7vmgtjk";
const CLOUDINARY_UPLOAD_PRESET = "LostSomething";


// ======================================
// 4. Get HTML Elements
// ======================================

const loginSection = document.getElementById("loginSection");
const loginButton = document.getElementById("loginButton");

const userSection = document.getElementById("userSection");
const userInfo = document.getElementById("userInfo");
const logoutButton = document.getElementById("logoutButton");

const reportForm = document.getElementById("reportForm");
const resultMessage = document.getElementById("resultMessage");

const imageInput = document.getElementById("img");
const previewImage = document.getElementById("previewImage");

const reportList = document.getElementById("reportList");
const myReportList = document.getElementById("myReportList");


// ======================================
// 5. Google Login
// ======================================

if (loginButton) {
    loginButton.addEventListener("click", async function () {
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
            console.error("Login error:", error);
            alert("Login failed: " + error.message);
        }
    });
}


// ======================================
// 6. Logout
// ======================================

if (logoutButton) {
    logoutButton.addEventListener("click", async function () {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Logout error:", error);
            alert("Logout failed: " + error.message);
        }
    });
}


// ======================================
// 7. Check Login Status
// ======================================

onAuthStateChanged(auth, function (user) {

    // Login and Logout section
    if (loginSection && userSection) {

        if (user) {
            loginSection.hidden = true;
            userSection.hidden = false;

            if (userInfo) {
                userInfo.textContent = "Logged in as: " + user.email;
            }

        } else {
            loginSection.hidden = false;
            userSection.hidden = true;
        }
    }

    // Report form
    if (reportForm) {
        reportForm.hidden = !user;
    }

    // My Report
    if (myReportList) {
        if (user) {
            loadMyReports(user.uid);
        } else {
            myReportList.textContent =
                "Please login to view your reports.";
        }
    }

    // All Reports
    if (reportList) {
        loadAllReports(user);
    }

});


// ======================================
// 8. Image Preview
// ======================================

if (imageInput && previewImage) {

    imageInput.addEventListener("change", function () {

        const file = imageInput.files[0];

        if (!file) {
            previewImage.style.display = "none";
            previewImage.src = "";
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Please select a JPG, PNG or WEBP image.");

            imageInput.value = "";
            previewImage.style.display = "none";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Image size must not exceed 5 MB.");

            imageInput.value = "";
            previewImage.style.display = "none";
            return;
        }

        previewImage.src = URL.createObjectURL(file);
        previewImage.style.display = "block";

    });

}


// ======================================
// 9. Upload Image to Cloudinary
// ======================================

async function uploadImageToCloudinary(file) {

    const uploadData = new FormData();

    uploadData.append("file", file);
    uploadData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
        {
            method: "POST",
            body: uploadData
        }
    );

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.error?.message || "Image upload failed."
        );
    }

    return result.secure_url;
}


// ======================================
// 10. Submit Report
// ======================================

if (reportForm) {

    reportForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const user = auth.currentUser;

        if (!user) {
            resultMessage.textContent = "Please login first.";
            resultMessage.style.color = "red";
            return;
        }

        const itemName = document.getElementById("itemname").value;
        const place = document.getElementById("place").value;
        const date = document.getElementById("date").value;
        const time = document.getElementById("time").value;
        const contact = document.getElementById("contact").value;

        const image = imageInput ? imageInput.files[0] : null;

        try {

            let imageUrl = "";

            // Upload image first
            if (image) {

                resultMessage.textContent = "Uploading image...";
                resultMessage.style.color = "blue";

                imageUrl = await uploadImageToCloudinary(image);
            }

            // Private data
            const privateData = {
                itemName: itemName,
                place: place,
                date: date,
                time: time,
                contact: contact,
                imageName: image ? image.name : "",
                imageUrl: imageUrl,
                status: "Searching",
                ownerUid: user.uid,
                createdAt: serverTimestamp()
            };

            // Public data
            const publicData = {
                itemName: itemName,
                place: place,
                date: date,
                time: time,
                imageName: image ? image.name : "",
                imageUrl: imageUrl,
                status: "Searching",
                createdAt: serverTimestamp()
            };

            // Create matching document IDs
            const privateRef = doc(collection(db, "reports"));
            const publicRef = doc(db, "publicReports", privateRef.id);

            // Save both documents together
            const batch = writeBatch(db);

            batch.set(privateRef, privateData);
            batch.set(publicRef, publicData);

            await batch.commit();

            console.log("Report saved! ID:", privateRef.id);

            resultMessage.textContent = "Your report has been saved!";
            resultMessage.style.color = "green";

            reportForm.reset();

            if (previewImage) {
                previewImage.src = "";
                previewImage.style.display = "none";
            }

            window.location.href = "index.html";

        } catch (error) {

            console.error("Error saving report:", error);

            resultMessage.textContent =
                "Unable to save report: " + error.message;

            resultMessage.style.color = "red";
        }

    });

}


// ======================================
// 11. Display All Reports
// ======================================

async function loadAllReports(currentUser) {

    if (!reportList) return;

    try {

        reportList.innerHTML = "Loading reports...";

        // Get all public reports
        const querySnapshot = await getDocs(
            collection(db, "publicReports")
        );

        // Store IDs of reports owned by current user
        const ownedReportIds = new Set();

        if (currentUser) {

            const ownedQuery = query(
                collection(db, "reports"),
                where("ownerUid", "==", currentUser.uid)
            );

            const ownedSnapshot = await getDocs(ownedQuery);

            ownedSnapshot.forEach(function (docSnapshot) {
                ownedReportIds.add(docSnapshot.id);
            });

        }

        reportList.innerHTML = "";

        let reportCount = 0;

        // Loop through public reports
        for (const docSnapshot of querySnapshot.docs) {

            const data = docSnapshot.data();

            // Show only Searching reports
            if (data.status !== "Searching") {
                continue;
            }

            reportCount++;

            const card = document.createElement("div");
            card.className = "report-card";

            // Item name
            const title = document.createElement("h2");
            title.textContent = data.itemName || "Unknown item";

            card.appendChild(title);

            // Image
            if (data.imageUrl) {

                const image = document.createElement("img");

                image.src = data.imageUrl;
                image.alt = data.itemName || "Lost item";
                image.className = "report-image";

                card.appendChild(image);
            }

            // Place
            const place = document.createElement("p");
            place.textContent = "Place: " + (data.place || "-");

            card.appendChild(place);

            // Date
            const date = document.createElement("p");
            date.textContent = "Date: " + (data.date || "-");

            card.appendChild(date);

            // Time
            const time = document.createElement("p");
            time.textContent =
                "Time: " + (data.time || "Not specified");

            card.appendChild(time);

            // Status
            const status = document.createElement("p");
            status.textContent = "Status: " + data.status;

            card.appendChild(status);

            reportList.appendChild(card);

        }

        if (reportCount === 0) {
            reportList.textContent = "No lost item reports found.";
        }

    } catch (error) {

        console.error("Error loading reports:", error);

        reportList.textContent =
            "Unable to load reports: " + error.message;

    }

}


// ======================================
// 12. Display My Reports
// ======================================


async function loadMyReports(userUid) {
    if (!myReportList) return;

    try {
        myReportList.textContent = "Loading your reports...";

        const q = query(
            collection(db, "reports"),
            where("ownerUid", "==", userUid)
        );

        const querySnapshot = await getDocs(q);
        myReportList.innerHTML = "";

        if (querySnapshot.empty) {
            myReportList.textContent = "You have not submitted any reports yet.";
            return;
        }

        querySnapshot.forEach(function (docSnapshot) {
            const data = docSnapshot.data();

            const card = document.createElement("div");
            card.className = "my-report-card";

            const title = document.createElement("h2");
            title.textContent = data.itemName || "Unknown item";
            card.appendChild(title);

            if (data.imageUrl) {
                const image = document.createElement("img");
                image.src = data.imageUrl;
                image.alt = data.itemName || "Reported item";
                image.className = "my-report-image";
                card.appendChild(image);
            }

            const place = document.createElement("p");
            place.textContent = "Place: " + (data.place || "-");

            const date = document.createElement("p");
            date.textContent = "Date: " + (data.date || "-");

            const time = document.createElement("p");
            time.textContent = "Time: " + (data.time || "Not specified");

            const contact = document.createElement("p");
            contact.textContent = "Contact: " + (data.contact || "-");

            const status = document.createElement("p");
            status.textContent = "Status: " + (data.status || "Searching");

            card.appendChild(place);
            card.appendChild(date);
            card.appendChild(time);
            card.appendChild(contact);
            card.appendChild(status);

            // แสดงปุ่มเฉพาะรายการที่ยังค้นหาอยู่
            if (data.status === "Searching") {
                const receivedButton = document.createElement("button");

                receivedButton.textContent = "Received My Item";
                receivedButton.className = "received-button";

                receivedButton.addEventListener("click", async function () {

                    try {
                        receivedButton.disabled = true;
                        receivedButton.textContent = "Updating...";

                        await markReportReturned(docSnapshot.id);

                        await loadMyReports(userUid);

                    } catch (error) {
                        console.error("Error updating report:", error);

                        receivedButton.disabled = false;
                        receivedButton.textContent = "Received My Item";

                        let errorMessage = card.querySelector(".received-error");

                        if (!errorMessage) {
                            errorMessage = document.createElement("p");
                            errorMessage.className = "received-error";
                            errorMessage.style.color = "red";
                            card.appendChild(errorMessage);
                        }

                        errorMessage.textContent =
                            "Unable to update report. Please try again.";
                    }
                });

                card.appendChild(receivedButton);
            }

            myReportList.appendChild(card);
        });

    } catch (error) {
        console.error("Error loading my reports:", error);
        myReportList.textContent =
            "Unable to load your reports: " + error.message;
    }
}

// ======================================
// 13. Mark Report as Returned
// ======================================

async function markReportReturned(reportId) {
    const user = auth.currentUser;

    if (!user) {
        throw new Error("Please login first.");
    }

    const privateRef = doc(db, "reports", reportId);
    const publicRef = doc(db, "publicReports", reportId);

    const privateSnapshot = await getDoc(privateRef);

    if (!privateSnapshot.exists()) {
        throw new Error("Report not found.");
    }

    const privateData = privateSnapshot.data();

    if (privateData.ownerUid !== user.uid) {
        throw new Error("You are not the owner of this report.");
    }

    if (privateData.status !== "Searching") {
        throw new Error("This report is not currently Searching.");
    }

    const batch = writeBatch(db);

    batch.update(privateRef, {
        status: "Returned"
    });

    batch.update(publicRef, {
        status: "Returned"
    });

    await batch.commit();
}
