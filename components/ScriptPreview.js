import React, { useState, useEffect } from 'react';
import {
    StyleSheet,
    Text,
    View,
    TouchableOpacity,
    ScrollView,
    Image,
    Modal,
    ActivityIndicator,
    TextInput,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { X, Play, Download, User, Volume2, Heart, Send, MessageSquare } from 'lucide-react-native';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

const THEME = {
    primary: '#00f2ff',
    bg: '#050510',
    surface: 'rgba(255,255,255,0.05)',
    text: '#ffffff',
    textMuted: 'rgba(255,255,255,0.4)',
    danger: '#ff4444'
};

export default function ScriptPreview({ visible, onClose, script, onDownload, onLike, onComment, user }) {
    const [sound, setSound] = useState(null);
    const [playingLineIndex, setPlayingLineIndex] = useState(null);
    const [comments, setComments] = useState([]);
    const [commentText, setCommentText] = useState('');
    const [loadingComments, setLoadingComments] = useState(false);

    useEffect(() => {
        let unsubscribe = () => { };
        if (visible && script && script.id) {
            setLoadingComments(true);
            const q = query(collection(db, 'community_scripts', script.id, 'comments'), orderBy('createdAt', 'desc'));
            unsubscribe = onSnapshot(q, (snapshot) => {
                setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                setLoadingComments(false);
            }, (err) => {
                console.error("Comments fetch error:", err);
                setLoadingComments(false);
            });
        }
        return () => {
            unsubscribe();
            if (sound) sound.unloadAsync();
        };
    }, [visible, script]);

    // Helper to get local cache path for a remote URL
    const getCacheUri = async (remoteUrl) => {
        if (!remoteUrl) return null;
        try {
            const filename = remoteUrl.split('/').pop().split('?')[0]; // Simple filename extraction
            const localUri = `${FileSystem.cacheDirectory}${filename}`;
            const fileInfo = await FileSystem.getInfoAsync(localUri);

            if (fileInfo.exists) {
                return localUri;
            }

            const downloadResult = await FileSystem.downloadAsync(remoteUrl, localUri);
            return downloadResult.uri;
        } catch (e) {
            console.error('Caching error:', e);
            return remoteUrl; // Fallback to remote
        }
    };

    const playAudio = async (uri, index) => {
        try {
            if (sound) {
                await sound.unloadAsync();
                setSound(null);
                setPlayingLineIndex(null);
            }

            setPlayingLineIndex(index);
            const cachedUri = await getCacheUri(uri);

            const { sound: newSound } = await Audio.Sound.createAsync(
                { uri: cachedUri },
                { shouldPlay: true }
            );

            setSound(newSound);
            setPlayingLineIndex(index);

            newSound.setOnPlaybackStatusUpdate((status) => {
                if (status.didJustFinish) {
                    setPlayingLineIndex(null);
                }
            });
        } catch (error) {
            console.error('Error playing preview audio', error);
        }
    };

    const handleSendComment = () => {
        if (!commentText.trim()) return;
        onComment(script.id, commentText);
        setCommentText('');
    };

    if (!script) return null;

    const hasLiked = user && script.likedBy && script.likedBy.includes(user.uid);

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
            <View style={styles.modalOverlay}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
                    style={styles.container}
                    keyboardVerticalOffset={0}
                >
                    <View style={styles.header}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.headerTitle}>Script Preview</Text>
                            <Text style={styles.headerSub}>Explore before you download</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <X color="#fff" size={24} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.content}>
                        <View style={styles.metaBox}>
                            <View style={styles.imageBox}>
                                {script.imageUri ? (
                                    <Image source={{ uri: script.imageUri }} style={styles.image} />
                                ) : (
                                    <User color="#222" size={40} />
                                )}
                            </View>
                            <View style={styles.metaText}>
                                <Text style={styles.scriptName}>{script.name}</Text>
                                <Text style={styles.authorText}>shared by {script.authorName || 'Anonymous'}</Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.likeBtn, hasLiked && styles.likeBtnActive]}
                                onPress={() => onLike(script.id)}
                            >
                                <Heart color={hasLiked ? '#fff' : THEME.primary} fill={hasLiked ? '#fff' : 'transparent'} size={20} />
                                <Text style={[styles.likeCount, hasLiked && { color: '#fff' }]}>{script.likesCount || 0}</Text>
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.sectionTitle}>DIALOGUE LINES</Text>

                        {script.lines && script.lines.map((line, index) => (
                            <View key={index} style={styles.lineCard}>
                                <View style={styles.lineRow}>
                                    <Text style={styles.lineText}>{line.text}</Text>
                                    {line.audioUrl && (
                                        <TouchableOpacity
                                            style={[styles.playBtn, playingLineIndex === index && styles.playBtnActive]}
                                            onPress={() => playAudio(line.audioUrl, index)}
                                        >
                                            {playingLineIndex === index ? (
                                                <ActivityIndicator size="small" color="#000" />
                                            ) : (
                                                <Volume2 color={THEME.primary} size={18} />
                                            )}
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>
                        ))}

                        <View style={styles.socialSection}>
                            <Text style={styles.sectionTitle}>COMMENTS ({comments.length})</Text>

                            <View style={styles.commentInputRow}>
                                <TextInput
                                    style={styles.commentInput}
                                    placeholder="Add a comment..."
                                    placeholderTextColor="#555"
                                    value={commentText}
                                    onChangeText={setCommentText}
                                    multiline
                                />
                                <TouchableOpacity
                                    style={[styles.sendBtn, !commentText.trim() && { opacity: 0.5 }]}
                                    onPress={handleSendComment}
                                    disabled={!commentText.trim()}
                                >
                                    <Send color="#000" size={18} />
                                </TouchableOpacity>
                            </View>

                            {loadingComments ? (
                                <ActivityIndicator color={THEME.primary} style={{ marginTop: 20 }} />
                            ) : comments.length > 0 ? (
                                comments.map(comment => (
                                    <View key={comment.id} style={styles.commentItem}>
                                        <View style={styles.commentAvatar}>
                                            <User color="#444" size={12} />
                                        </View>
                                        <View style={styles.commentBody}>
                                            <Text style={styles.commentUser}>{comment.authorName}</Text>
                                            <Text style={styles.commentText}>{comment.text}</Text>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                <View style={styles.noComments}>
                                    <MessageSquare color="#222" size={32} />
                                    <Text style={styles.noCommentsText}>No comments yet</Text>
                                </View>
                            )}
                        </View>

                        <View style={{ height: 100 }} />
                    </ScrollView>

                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={styles.downloadBtn}
                            onPress={() => {
                                onDownload(script);
                                onClose();
                            }}
                        >
                            <Download color="#000" size={20} />
                            <Text style={styles.downloadBtnText}>DOWNLOAD SCRIPT</Text>
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'flex-end' },
    container: { backgroundColor: '#0a0a15', borderTopLeftRadius: 30, borderTopRightRadius: 30, height: '85%', overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', padding: 25, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
    headerTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
    headerSub: { color: THEME.primary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginTop: 2 },
    closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center' },
    content: { flex: 1, padding: 20 },
    metaBox: { flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: 30, backgroundColor: 'rgba(255,255,255,0.03)', padding: 15, borderRadius: 20 },
    imageBox: { width: 60, height: 60, borderRadius: 12, backgroundColor: '#111', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
    image: { width: '100%', height: '100%' },
    metaText: { flex: 1 },
    scriptName: { color: '#fff', fontSize: 20, fontWeight: '900' },
    authorText: { color: '#666', fontSize: 11, marginTop: 4 },
    likeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,242,255,0.05)', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,242,255,0.1)' },
    likeBtnActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
    likeCount: { color: THEME.primary, fontSize: 13, fontWeight: '900' },
    sectionTitle: { color: '#444', fontSize: 10, fontWeight: '900', letterSpacing: 2, marginBottom: 15, marginLeft: 5 },
    lineCard: { backgroundColor: 'rgba(255,255,255,0.03)', padding: 15, borderRadius: 15, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: THEME.primary },
    lineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 15 },
    lineText: { color: '#eee', fontSize: 15, flex: 1, lineHeight: 22 },
    playBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(0,242,255,0.1)', justifyContent: 'center', alignItems: 'center' },
    playBtnActive: { backgroundColor: THEME.primary },

    socialSection: { marginTop: 40, paddingBottom: 20 },
    commentInputRow: { flexDirection: 'row', gap: 10, marginBottom: 25 },
    commentInput: { flex: 1, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 12, paddingHorizontal: 15, paddingVertical: 10, color: '#fff', fontSize: 13, maxHeight: 100 },
    sendBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: THEME.primary, justifyContent: 'center', alignItems: 'center' },
    commentItem: { flexDirection: 'row', gap: 12, marginBottom: 15, backgroundColor: 'rgba(255,255,255,0.02)', padding: 12, borderRadius: 15 },
    commentAvatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#222', justifyContent: 'center', alignItems: 'center' },
    commentBody: { flex: 1 },
    commentUser: { color: THEME.primary, fontSize: 11, fontWeight: '900', marginBottom: 2 },
    commentText: { color: '#aaa', fontSize: 13, lineHeight: 18 },
    noComments: { alignItems: 'center', paddingVertical: 40, opacity: 0.3 },
    noCommentsText: { color: '#666', fontSize: 12, marginTop: 10, fontWeight: '700' },

    footer: { paddingVertical: 20, paddingHorizontal: 25, backgroundColor: '#0a0a15', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
    downloadBtn: { backgroundColor: THEME.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 18, borderRadius: 20 },
    downloadBtnText: { color: '#000', fontWeight: '900', fontSize: 15 }
});
