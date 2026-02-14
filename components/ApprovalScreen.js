import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { auth, db } from '../firebaseConfig';
import { signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';

const THEME = {
    primary: '#00EAFF',
    background: '#050511',
    surface: '#0A0A1F',
    text: '#FFFFFF',
    textDim: '#8F9BB3',
};

export default function ApprovalScreen({ user }) {
    useEffect(() => {
        // Listen for changes to the user's document in Firestore
        // The main App.js handles the navigation when status changes,
        // but we can also add logic here if needed.
        // This is mainly a passive "Waiting Room" screen.
    }, []);

    const handleLogout = () => {
        signOut(auth);
    };

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                <Text style={styles.icon}>⏳</Text>
                <Text style={styles.title}>Approval Pending</Text>
                <Text style={{ color: 'gray', fontSize: 10, marginBottom: 5 }}>v1.1 (Fix)</Text>
                <Text style={styles.message}>
                    Thanks for signing up! Your account is currently under review.
                    {'\n\n'}
                    Please wait for an administrator to approve your access.
                    You can close the app and check back later.
                </Text>

                <View style={styles.userInfo}>
                    <Text style={styles.label}>Account Email:</Text>
                    <Text style={styles.email}>{user?.email}</Text>
                </View>

                <TouchableOpacity style={styles.button} onPress={handleLogout}>
                    <Text style={styles.buttonText}>Log Out</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: THEME.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    content: {
        backgroundColor: THEME.surface,
        padding: 30,
        borderRadius: 20,
        alignItems: 'center',
        width: '100%',
        maxWidth: 340,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    icon: {
        fontSize: 48,
        marginBottom: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: THEME.text,
        marginBottom: 15,
        textAlign: 'center',
    },
    message: {
        fontSize: 16,
        color: THEME.textDim,
        textAlign: 'center',
        lineHeight: 24,
        marginBottom: 30,
    },
    userInfo: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        padding: 15,
        borderRadius: 10,
        width: '100%',
        marginBottom: 20,
        alignItems: 'center',
    },
    label: {
        color: THEME.textDim,
        fontSize: 12,
        marginBottom: 4,
    },
    email: {
        color: THEME.text,
        fontWeight: 'bold',
        fontSize: 16,
    },
    button: {
        paddingVertical: 12,
        paddingHorizontal: 30,
        borderRadius: 25,
        borderWidth: 1,
        borderColor: THEME.primary,
    },
    buttonText: {
        color: THEME.primary,
        fontWeight: 'bold',
    },
});
