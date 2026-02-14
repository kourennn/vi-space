import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Platform, KeyboardAvoidingView } from 'react-native';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';

const THEME = {
    primary: '#00EAFF',
    secondary: '#5D3FD3',
    background: '#050511',
    surface: '#0A0A1F',
    text: '#FFFFFF',
    textDim: '#8F9BB3',
    danger: '#FF4444',
    success: '#00C851',
    border: '#1F1F35',
};

export default function AuthScreen({ onSuccess }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLogin, setIsLogin] = useState(true);
    const [loading, setLoading] = useState(false);

    const handleAuth = async () => {
        if (!email || !password) {
            Alert.alert('Error', 'Please fill in all fields');
            return;
        }

        setLoading(true);
        try {
            if (isLogin) {
                await signInWithEmailAndPassword(auth, email, password);
                if (onSuccess) onSuccess(email, password);
            } else {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                // Create user document in Firestore with pending status
                await setDoc(doc(db, 'users', userCredential.user.uid), {
                    email: email,
                    status: 'pending',
                    createdAt: serverTimestamp(),
                    device: Platform.OS,
                });
                if (onSuccess) onSuccess(email, password);
            }
        } catch (error) {
            console.error(error);
            let msg = error.message;
            if (msg.includes('auth/invalid-email')) msg = 'Invalid email address';
            if (msg.includes('auth/user-not-found')) msg = 'User not found';
            if (msg.includes('auth/wrong-password')) msg = 'Incorrect password';
            if (msg.includes('auth/email-already-in-use')) msg = 'Email already in use';
            if (msg.includes('auth/weak-password')) msg = 'Password should be at least 6 characters';
            Alert.alert('Authentication Failed', msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <View style={styles.logoCircle}>
                <Text style={styles.logoText}>VI</Text>
            </View>
            <Text style={styles.title}>VI SPACE</Text>
            <Text style={styles.subtitle}>{isLogin ? 'Welcome Back' : 'Create Account'}</Text>

            <View style={styles.form}>
                <TextInput
                    style={styles.input}
                    placeholder="Email"
                    placeholderTextColor="#666"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                />
                <TextInput
                    style={styles.input}
                    placeholder="Password"
                    placeholderTextColor="#666"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                />

                <TouchableOpacity
                    style={styles.button}
                    onPress={handleAuth}
                    disabled={loading}
                >
                    {loading ? (
                        <ActivityIndicator color="#000" />
                    ) : (
                        <Text style={styles.buttonText}>{isLogin ? 'Login' : 'Sign Up'}</Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity onPress={() => setIsLogin(!isLogin)} style={styles.switchButton}>
                    <Text style={styles.switchText}>
                        {isLogin ? "Don't have an account? Sign Up" : "Already have an account? Login"}
                    </Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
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
    logoCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(93, 63, 211, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        borderWidth: 1,
        borderColor: THEME.primary,
    },
    logoText: {
        color: THEME.primary,
        fontSize: 32,
        fontWeight: '900',
        fontStyle: 'italic',
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: THEME.text,
        marginBottom: 10,
        letterSpacing: 2,
    },
    subtitle: {
        fontSize: 16,
        color: THEME.textDim,
        marginBottom: 40,
    },
    form: {
        width: '100%',
        maxWidth: 340,
    },
    input: {
        backgroundColor: THEME.surface,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        color: THEME.text,
        borderWidth: 1,
        borderColor: THEME.border,
    },
    button: {
        backgroundColor: THEME.primary,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 10,
    },
    buttonText: {
        color: '#000',
        fontWeight: 'bold',
        fontSize: 16,
    },
    switchButton: {
        marginTop: 20,
        alignItems: 'center',
    },
    switchText: {
        color: THEME.primary,
        fontSize: 14,
    },
});
