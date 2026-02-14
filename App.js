import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Dimensions,
  Alert,
  Animated,
  TextInput,
  Modal,
  Image,
  Linking,
  Platform,
  BackHandler
} from 'react-native';
import { Video, Audio } from 'expo-av';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Plus, Play, Pause, X, Settings, User, Users, History, Heart, Edit2, Info, Globe, BookOpen, ChevronRight, MessageSquare, Zap, SkipBack, SkipForward, Wind, Activity, Award, ChevronLeft, Share2, Download, LogOut, Trash2, Mic, Gauge } from 'lucide-react-native';
import { onAuthStateChanged, signOut, deleteUser, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, onSnapshot, collection, addDoc, getDocs, query, orderBy, serverTimestamp, deleteDoc, updateDoc, increment, writeBatch, where } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from './firebaseConfig';
import AuthScreen from './components/AuthScreen';
import ApprovalScreen from './components/ApprovalScreen';
import ExercisePlayer from './components/ExercisePlayer';
import ScriptCreator from './components/ScriptCreator';
import ScriptPreview from './components/ScriptPreview';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';

const { width, height } = Dimensions.get('window');

const CLOUDINARY_CLOUD_NAME = 'dyju6pvql';
const CLOUDINARY_UPLOAD_PRESET = 'f52gcz2w';

const CURRENT_VERSION = '1.2.0';
const CHANGELOG = [
  {
    version: '1.2.0',
    date: 'Feb 10, 2026',
    changes: [
      'Added "What\'s New" update popup after login',
      'Fixed Resonance Elevator layout — HEAD/MASK/CHEST labels no longer overlap the timer',
      'Fixed Articulation Sprints animation — smooth instead of stop-motion',
      'Fixed Humming & Vowel Modifiers layout — text no longer covered by timer',
      'Android back button now goes to home tab instead of closing the app',
      'Exercise Player now uses ScrollView for better layout on all screen sizes',
    ]
  },
  {
    version: '1.1.0',
    date: 'Feb 7, 2026',
    changes: [
      'Added Vocal Lab with 5 SOVT exercises',
      'Added Exercise Player with timer and visual animations',
      'Data persistence with AsyncStorage',
      'Profile image and name editing',
    ]
  },
];

const THEME = {
  primary: '#00f2ff',
  secondary: '#bd00ff',
  bg: '#050510',
  surface: 'rgba(255,255,255,0.03)',
  text: '#ffffff',
  textMuted: 'rgba(255,255,255,0.4)',
};

const getStorageKeys = (uid) => {
  const prefix = uid ? `@vispace_${uid}_` : '@vispace_shared_';
  return {
    CHARACTERS: `${prefix}characters`,
    HISTORY: `${prefix}history`,
    FAVORITES: `${prefix}favorites`,
    PROFILE_NAME: `${prefix}profile_name`,
    CUSTOM_SCRIPTS: `${prefix}custom_scripts`,
  };
};

// Device-wide guard to ensure migration only happens once
const MIGRATION_DONE_KEY = '@vispace_migration_v4_done';

// Legacy keys for migration
const LEGACY_KEYS = {
  CHARACTERS: '@vispace_characters',
  HISTORY: '@vispace_history',
  FAVORITES: '@vispace_favorites',
  PROFILE_NAME: '@vispace_profile_name',
  CUSTOM_SCRIPTS: '@vispace_custom_scripts',
};

const TabItem = ({ icon: Icon, label, active, onPress }) => (
  <TouchableOpacity onPress={onPress} style={styles.navItem}>
    <Icon color={active ? THEME.primary : '#444'} size={22} />
    <Text style={[styles.navLab, active && { color: THEME.primary }]}>{label}</Text>
  </TouchableOpacity>
);

const SplashScreen = ({ onFinish, profileName }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1500, useNativeDriver: false }),
      Animated.delay(1000),
      Animated.timing(fadeAnim, { toValue: 0, duration: 800, useNativeDriver: false })
    ]).start(() => onFinish());
  }, []);
  return (
    <View style={styles.splashContainer}>
      <Animated.View style={{ opacity: fadeAnim, alignItems: 'center' }}>
        <View style={styles.logoCircle}><Text style={styles.logoText}>VI</Text></View>
        <Text style={styles.splashTitle}>VI SPACE v1.1</Text>
        {profileName && profileName !== 'Unnamed Profile' ? (
          <Text style={styles.splashSubtitle}>Welcome, {profileName}</Text>
        ) : (
          <Text style={styles.splashSubtitle}>made by Group One (2026)</Text>
        )}
      </Animated.View>
    </View>
  );
};

const DirectTab = (props) => {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUri, setRecordedUri] = useState(null);

  const togglePlayPause = async () => {
    if (videoRef.current) {
      const status = await videoRef.current.getStatusAsync();
      if (status.isPlaying) {
        await videoRef.current.pauseAsync();
        setIsPlaying(false);
      } else {
        await videoRef.current.playAsync();
        setIsPlaying(true);
      }
    }
  };

  const cycleSpeed = async () => {
    const speeds = [1.0, 1.25, 1.5, 2.0, 0.5, 0.75];
    const currentIndex = speeds.indexOf(playbackSpeed);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    setPlaybackSpeed(nextSpeed);
    if (videoRef.current) {
      await videoRef.current.setRateAsync(nextSpeed, true);
    }
  };

  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') return Alert.alert('Permission Denied', 'Please allow microphone access to record.');

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
      setIsRecording(true);

      if (videoRef.current) {
        await videoRef.current.setPositionAsync(0);
        await videoRef.current.playAsync();
        setIsPlaying(true);
      }
    } catch (err) {
      console.error('Failed to start recording', err);
      Alert.alert('Recording Error', 'Failed to start recording.');
    }
  };

  const stopRecording = async () => {
    setIsRecording(false);
    if (recording) {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecordedUri(uri);
      setRecording(null);
    }
    if (videoRef.current) await videoRef.current.pauseAsync();
    setIsPlaying(false);
  };

  const playRecordedAudio = async () => {
    if (recordedUri) {
      const { sound } = await Audio.Sound.createAsync({ uri: recordedUri });
      await sound.playAsync();
    }
  };

  const saveToHistory = () => {
    if (!props.videoUri) return;
    const newItem = {
      id: Date.now().toString(),
      name: `Session: ${new Date().toLocaleDateString()}`,
      date: new Date().toLocaleString(),
      videoUri: props.videoUri,
      recordedUri: recordedUri,
      script: props.currentScript
    };
    props.setHistory([newItem, ...props.history]);
    Alert.alert('Saved', 'Session saved to your history!');
    setRecordedUri(null);
  };

  const skipBackward = async () => {
    if (videoRef.current) {
      const status = await videoRef.current.getStatusAsync();
      const newPos = Math.max(0, status.positionMillis - 5000);
      await videoRef.current.setPositionAsync(newPos);
    }
  };

  const skipForward = async () => {
    if (videoRef.current) {
      const status = await videoRef.current.getStatusAsync();
      const newPos = Math.min(status.durationMillis || 0, status.positionMillis + 5000);
      await videoRef.current.setPositionAsync(newPos);
    }
  };

  return (
    <ScrollView style={styles.tabContent}>
      <View style={styles.engineBox}>
        <Text style={styles.engineBoxTitle}>Session Lab</Text>
        <Text style={{ color: '#fff', fontSize: 13, lineHeight: 20 }}>
          Welcome to the Session Lab. Use this space to review your video recordings and practice your voice lines.
          The previous AI transcription feature has been removed as we transition to a full vocal training suite.
        </Text>
      </View>

      {props.videoUri ? (
        <View style={styles.videoContainer}>
          <Video
            ref={videoRef}
            source={{ uri: props.videoUri }}
            style={styles.vidFull}
            resizeMode="contain"
            shouldPlay={false}
            onPlaybackStatusUpdate={(status) => {
              if (status.isLoaded) setIsPlaying(status.isPlaying);
            }}
          />
          <View style={styles.videoOverlay}>
            <TouchableOpacity
              style={[styles.videoControlBtn, { position: 'absolute', top: 20, left: 20, backgroundColor: 'rgba(255,255,255,0.1)' }]}
              onPress={cycleSpeed}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Gauge color="#fff" size={16} />
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>{playbackSpeed}x</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.videoControlBtn} onPress={skipBackward}>
              <SkipBack color="#fff" size={24} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.videoControlBtnMain} onPress={togglePlayPause}>
              {isPlaying ? <Pause color="#fff" size={32} /> : <Play color="#fff" size={32} />}
            </TouchableOpacity>
            <TouchableOpacity style={styles.videoControlBtn} onPress={skipForward}>
              <SkipForward color="#fff" size={24} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.videoControlBtn, { position: 'absolute', right: 20, backgroundColor: 'rgba(255,255,255,0.1)' }]}
              onPress={props.pickMedia}
            >
              <Edit2 color="#fff" size={20} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.videoControlBtn, {
                position: 'absolute', bottom: 20, alignSelf: 'center',
                backgroundColor: isRecording ? '#ff4444' : 'rgba(255,255,255,0.1)',
                width: 100, borderRadius: 10, flexDirection: 'row', gap: 8
              }]}
              onPress={isRecording ? stopRecording : startRecording}
            >
              <Mic color={isRecording ? "#fff" : THEME.primary} size={16} />
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>{isRecording ? 'STOP' : 'RECORD'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity style={styles.bigCard} onPress={props.pickMedia}>
          <View style={{ alignItems: 'center' }}>
            <Plus color={THEME.primary} size={48} />
            <Text style={styles.cardTxt}>Import Project Media</Text>
          </View>
        </TouchableOpacity>
      )}

      {recordedUri && (
        <View style={[styles.engineBox, { marginTop: 0, flexDirection: 'row', alignItems: 'center', gap: 15 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.engineBoxTitle}>Review Take</Text>
            <Text style={{ color: '#fff', fontSize: 11 }}>Recording captured! Listen back or save it.</Text>
          </View>
          <TouchableOpacity
            style={[styles.videoControlBtn, { backgroundColor: THEME.primary }]}
            onPress={playRecordedAudio}
          >
            <Play color="#000" size={20} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.videoControlBtn, { backgroundColor: 'rgba(255,255,255,0.1)' }]}
            onPress={saveToHistory}
          >
            <Download color="#fff" size={20} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.videoControlBtn, { backgroundColor: 'rgba(255,0,0,0.1)' }]}
            onPress={() => setRecordedUri(null)}
          >
            <Trash2 color="#ff4444" size={20} />
          </TouchableOpacity>
        </View>
      )}

      <View style={{ marginTop: 10 }}>
        {props.currentScript && props.currentScript.length > 0 ? (
          props.currentScript.map((l, i) => (
            <View key={i} style={[styles.line, props.readersMode && styles.lineReaders]}>
              <Text style={[styles.lText, props.readersMode && styles.lTextReaders]}>{l.text}</Text>
              {l.romaji ? <Text style={styles.lRom}>{l.romaji}</Text> : null}
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <MessageSquare color="#222" size={40} />
            <Text style={{ color: '#444', marginTop: 10 }}>No script loaded</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const WarmupsTab = ({ onSelect }) => {
  const exercises = [
    {
      id: 1,
      title: 'SOVT: Lip Trills',
      sub: 'Pressure Balance',
      icon: Activity,
      color: '#00f2ff',
      startTip: 'Prepare to glide from your lowest to highest note. Keep your lips loose and vibrating.',
      activeTip: 'Focus on consistent air pressure. If the trill stops, you are using too much or too little air.'
    },
    {
      id: 2,
      title: 'SOVT: Humming',
      sub: 'Facial Placement',
      icon: Zap,
      color: '#bd00ff',
      startTip: 'Find the "buzz" in your nose and lips. Keep your jaw relaxed.',
      activeTip: 'Direct the sound forward into your "mask". You should feel a slight tickle on your lips.'
    },
    {
      id: 3,
      title: 'Resonance Elevator',
      sub: 'Acting Special',
      icon: Wind,
      color: '#ffbd00',
      startTip: 'Shift your voice intentionally between your Chest, Mask, and Head voice.',
      activeTip: 'Visualize a literal elevator moving up and down your body as your pitch and tone shift.'
    },
    {
      id: 4,
      title: 'Vowel Modifiers',
      sub: 'Vocal Color',
      icon: Globe,
      color: '#00ff88',
      startTip: 'Hold a single note and change its color by altering your mouth shape.',
      activeTip: 'Go from a bright "EE" to a dark "OO" while keeping the pitch exactly the same.'
    },
    {
      id: 5,
      title: 'Articulation Sprints',
      sub: 'Speech Clarity',
      icon: MessageSquare,
      color: '#ff4400',
      startTip: 'Prepare for rapid-fire drills. Focus on the hard consonants (P, T, K).',
      activeTip: 'Stay crisp. Every syllable should be distinct, even as you speed up.'
    },
  ];

  return (
    <ScrollView style={styles.tabContent}>
      <Text style={styles.tabTitle}>Vocal Lab</Text>
      <View style={styles.exerciseGrid}>
        {exercises.map(ex => {
          const IconComponent = ex.icon;
          return (
            <TouchableOpacity key={ex.id} style={styles.exerciseCard} onPress={() => onSelect(ex)}>
              <View style={[styles.exIconCircle, { borderColor: ex.color }]}>
                <IconComponent color={ex.color} size={24} />
              </View>
              <Text style={styles.exTitle}>{ex.title}</Text>
              <Text style={styles.exSub}>{ex.sub}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ height: 100 }} />
    </ScrollView>
  );
};

const LibraryTab = ({ characters, selectChar, activeSubTab = 'curated', setSubTab, profileName, customScripts, communityScripts, onAddScript, onEditScript, onShare, onPreview, onDownload, onDeleteCommunity, onDeleteCustom, user, isLoadingCommunity }) => (
  <View style={styles.tabContent}>
    <View style={styles.rowBetween}>
      <Text style={styles.tabTitle}>The Library</Text>
      <TouchableOpacity style={styles.addButton} onPress={onAddScript}><Plus color="#000" size={24} /></TouchableOpacity>
    </View>
    <View style={styles.subTabNav}>
      <TouchableOpacity style={[styles.subTabBtn, activeSubTab === 'curated' && styles.subTabActive]} onPress={() => setSubTab('curated')}>
        <Text style={[styles.subTabText, activeSubTab === 'curated' && { color: '#000' }]}>CURATED</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.subTabBtn, activeSubTab === 'community' && styles.subTabActive]} onPress={() => setSubTab('community')}>
        <Text style={[styles.subTabText, activeSubTab === 'community' && { color: '#000' }]}>COMMUNITY</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.subTabBtn, activeSubTab === 'custom' && styles.subTabActive]} onPress={() => setSubTab('custom')}>
        <Text style={[styles.subTabText, activeSubTab === 'custom' && { color: '#000' }]}>{profileName ? profileName.toUpperCase() : 'BLANK'}</Text>
      </TouchableOpacity>
    </View>
    <ScrollView contentContainerStyle={styles.grid}>
      {activeSubTab === 'curated' && (
        characters.map(c => (
          <TouchableOpacity key={c.id} style={styles.gridItem} onPress={() => selectChar(c)}>
            <View style={styles.gridImage}>
              {c.imageUri ? <Image source={{ uri: c.imageUri }} style={styles.gridImageFull} /> : <User color="#222" size={32} />}
            </View>
            <Text style={{ color: '#fff', textAlign: 'center', marginTop: 10, fontSize: 13, fontWeight: '700' }}>{c.name}</Text>
          </TouchableOpacity>
        ))
      )}
      {activeSubTab === 'community' && (
        isLoadingCommunity ? (
          <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator size="large" color={THEME.primary} /><Text style={{ color: '#666', marginTop: 10 }}>Loading community...</Text></View>
        ) : communityScripts.length > 0 ? (
          communityScripts.map(c => {
            const isAdmin = user && user.email === 'karlthewinner@gmail.com';
            const isAuthor = user && user.uid === c.authorId;
            const canDelete = isAdmin || isAuthor;

            return (
              <TouchableOpacity key={c.id} style={styles.gridItem} onPress={() => onPreview(c)}>
                <View style={styles.gridImage}>
                  {c.imageUri ? <Image source={{ uri: c.imageUri }} style={styles.gridImageFull} /> : <User color="#222" size={32} />}
                  <TouchableOpacity style={{ position: 'absolute', top: 5, right: 5, backgroundColor: 'rgba(0,0,0,0.6)', padding: 4, borderRadius: 10 }} onPress={() => onDownload(c)}>
                    <Download color={THEME.primary} size={16} />
                  </TouchableOpacity>
                  {canDelete && (
                    <TouchableOpacity style={{ position: 'absolute', top: 5, left: 5, backgroundColor: 'rgba(255,0,0,0.6)', padding: 4, borderRadius: 10 }} onPress={() => onDeleteCommunity(c.id)}>
                      <Trash2 color="#fff" size={16} />
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={{ color: '#fff', textAlign: 'center', marginTop: 10, fontSize: 13, fontWeight: '700' }}>{c.name}</Text>
                <Text style={{ color: '#666', textAlign: 'center', fontSize: 10 }}>by {c.authorName}</Text>
              </TouchableOpacity>
            );
          })
        ) : (
          <View style={styles.emptyState}>
            <Globe color="#222" size={48} /><Text style={styles.emptyText}>Community Feed</Text><Text style={styles.emptySubtext}>Be the first to share a script!</Text>
          </View>
        )
      )}
      {activeSubTab === 'custom' && (
        customScripts.length > 0 ? (
          customScripts.map(c => (
            <TouchableOpacity key={c.id} style={styles.gridItem} onPress={() => onEditScript(c)} onLongPress={() => onDeleteCustom(c.id)} delayLongPress={500}>
              <View style={styles.gridImage}>
                {c.imageUri ? <Image source={{ uri: c.imageUri }} style={styles.gridImageFull} /> : <User color="#222" size={32} />}
                <TouchableOpacity style={{ position: 'absolute', top: 5, right: 5, backgroundColor: 'rgba(0,0,0,0.6)', padding: 4, borderRadius: 10 }} onPress={() => onShare(c)}>
                  <Share2 color={THEME.primary} size={16} />
                </TouchableOpacity>
              </View>
              <Text style={{ color: '#fff', textAlign: 'center', marginTop: 10, fontSize: 13, fontWeight: '700' }}>{c.name}</Text>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Edit2 color="#222" size={48} /><Text style={styles.emptyText}>No Scripts Yet</Text><Text style={styles.emptySubtext}>Tap the + button to create one</Text>
          </View>
        )
      )}
    </ScrollView>
  </View>
);

const HistoryTab = ({ history, setHistory, onReviewItem }) => {
  const deleteHistoryItem = (itemId) => {
    Alert.alert('Delete History', 'Remove this session from history?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setHistory(prev => prev.filter(h => h.id !== itemId)) }
    ]);
  };
  return (
    <ScrollView style={styles.tabContent}>
      <Text style={styles.tabTitle}>Recent History</Text>
      {history.length === 0 ? (
        <View style={styles.emptyState}><History color="#333" size={48} /><Text style={styles.emptyText}>No history yet</Text><Text style={styles.emptySubtext}>Import videos to see them here</Text></View>
      ) : (
        history.map(h => (
          <View key={h.id} style={styles.histItem}>
            <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 15 }} onPress={() => onReviewItem(h)}>
              <View style={styles.histIcon}><History color={THEME.primary} size={20} /></View>
              <View style={{ flex: 1 }}><Text style={{ color: '#fff', fontWeight: '700' }}>{h.name}</Text><Text style={{ color: '#444', fontSize: 11 }}>{h.date}</Text></View>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <TouchableOpacity style={styles.reviewBadge} onPress={() => onReviewItem(h)}><Play color={THEME.primary} size={14} /><Text style={styles.reviewText}>Review</Text></TouchableOpacity>
              <TouchableOpacity style={{ padding: 5 }} onPress={() => deleteHistoryItem(h.id)}><X color="#444" size={16} /></TouchableOpacity>
            </View>
          </View>
        ))
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );
};

const ProfileTab = ({ characters, favorites, setFavorites, profileName, setProfileName, user }) => {
  const [profileImage, setProfileImage] = useState(null);
  const uid = user?.uid;
  const imageKey = uid ? `@vispace_${uid}_profile_image` : '@vispace_profile_image';

  useEffect(() => {
    const loadProfileImage = async () => {
      let uri = await AsyncStorage.getItem(imageKey);
      if (!uri) {
        // Migration: check legacy key
        uri = await AsyncStorage.getItem('@vispace_profile_image');
        if (uri && uid) {
          console.log("Migrating profile image for:", uid);
          await AsyncStorage.setItem(imageKey, uri);
        }
      }
      if (uri) setProfileImage(uri);
      else setProfileImage(null); // Explicitly clear if nothing found
    };
    loadProfileImage();
  }, [uid]);

  const pickProfileImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled) {
      const uri = result.assets[0].uri;
      setProfileImage(uri);
      await AsyncStorage.setItem(imageKey, uri);
    }
  };
  return (
    <ScrollView style={styles.tabContent}>
      <View style={{ alignItems: 'center', marginVertical: 30 }}>
        <TouchableOpacity onPress={pickProfileImage} style={styles.profileCircle}>
          {profileImage ? <Image source={{ uri: profileImage }} style={{ width: '100%', height: '100%', borderRadius: 50 }} /> : <User color="#fff" size={40} />}
        </TouchableOpacity>
        <TextInput value={profileName} onChangeText={setProfileName} style={styles.profNameInput} placeholder="Unnamed Profile" placeholderTextColor={THEME.textMuted} textAlign="center" />
        <View style={{ marginTop: 10, paddingHorizontal: 20, alignItems: 'center' }}>
          <Text style={{ color: THEME.primary, fontSize: 13, fontWeight: '700', textAlign: 'center' }}>Reminder from Kouren:</Text>
          <Text style={{ color: '#fff', fontSize: 13, textAlign: 'center', marginTop: 4, fontStyle: 'italic' }}>"Don't forget to practice and don't give up!"</Text>
        </View>
      </View>
      <View style={styles.statLine}><Text style={styles.statLabel}>DUBBED SPACES: {characters.length}</Text></View>
      <View style={styles.rowBetween}><Text style={{ color: THEME.primary, fontWeight: '900', fontSize: 13 }}>SHOWCASE GRID</Text></View>
      <View style={styles.pickerWrap}>
        <Picker
          selectedValue={null}
          onValueChange={(v) => { if (v) { const char = characters.find(c => c.id === v); if (char && !favorites.find(f => f.id === v)) setFavorites([...favorites, char]); } }}
          style={{ color: '#fff' }}
        >
          <Picker.Item label="Add to showcase..." value={null} color="#666" />
          {characters.map(c => <Picker.Item key={c.id} label={c.name} value={c.id} />)}
        </Picker>
      </View>
      <View style={styles.grid}>
        {favorites.map(f => (
          <View key={f.id} style={styles.gridItem}>
            <View style={styles.gridImage}>{f.imageUri ? <Image source={{ uri: f.imageUri }} style={styles.gridImageFull} /> : <Heart color={THEME.primary} size={20} />}</View>
            <Text style={{ color: '#fff', fontSize: 11, marginTop: 8, textAlign: 'center' }}>{f.name}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const CustomizationScreen = ({ user, onComplete }) => {
  const [name, setName] = useState('');
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled) setImage(result.assets[0].uri);
  };

  const handleFinish = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Please enter your name.');
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: name,
        setupComplete: true
      });
      if (image) await AsyncStorage.setItem(`@vispace_${user.uid}_profile_image`, image);
      await AsyncStorage.setItem(`@vispace_${user.uid}_profile_name`, name);
      onComplete(name);
    } catch (e) {
      Alert.alert('Error', 'Failed to save profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { padding: 30, justifyContent: 'center' }]}>
      <Text style={[styles.tabTitle, { textAlign: 'center', marginBottom: 10 }]}>Set Up Your Identity</Text>
      <Text style={{ color: THEME.textMuted, textAlign: 'center', marginBottom: 40 }}>Welcome to the VI community. How should we call you?</Text>
      <TouchableOpacity onPress={pickImage} style={[styles.profileCircle, { alignSelf: 'center', marginBottom: 15 }]}>
        {image ? <Image source={{ uri: image }} style={{ width: '100%', height: '100%', borderRadius: 50 }} /> : <User color="#fff" size={40} />}
      </TouchableOpacity>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: 30 }}>
        <TouchableOpacity onPress={pickImage}><Text style={{ color: THEME.primary, fontWeight: '700' }}>{image ? 'Change Photo' : 'Add Photo'}</Text></TouchableOpacity>
        {!image && <TouchableOpacity onPress={() => handleFinish()}><Text style={{ color: THEME.textMuted, fontWeight: '700' }}>SKIP PHOTO</Text></TouchableOpacity>}
      </View>

      <TextInput value={name} onChangeText={setName} style={styles.profNameInput} placeholder="Enter Your Name" placeholderTextColor={THEME.textMuted} textAlign="center" autoFocus />

      <TouchableOpacity
        style={[styles.authBtn, { marginTop: 40, backgroundColor: THEME.primary, shadowColor: THEME.primary, shadowOpacity: 0.5, shadowRadius: 10, elevation: 10 }]}
        onPress={handleFinish}
        disabled={loading}
      >
        {loading ? <ActivityIndicator color="#000" /> : <Text style={[styles.authBtnText, { color: '#000', fontWeight: '900' }]}>OKAY, LET'S GO</Text>}
      </TouchableOpacity>
    </View>
  );
};

const renderTabContent = (tab, props) => {
  switch (tab) {
    case 'direct': return <DirectTab {...props} />;
    case 'warmups': return <WarmupsTab onSelect={props.setTrainingExercise} />;
    case 'characters': return <LibraryTab {...props} />;
    case 'history': return <HistoryTab {...props} />;
    case 'profile': return <ProfileTab {...props} />;
    default: return null;
  }
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState('direct');
  const [librarySubTab, setLibrarySubTab] = useState('curated');
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState('loading'); // 'loading' | 'unauthenticated' | 'pending' | 'active'
  const [isAuthLoaded, setIsAuthLoaded] = useState(false); // New explicit loading check
  const [isReadersMode, setIsReadersMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [infoModal, setInfoModal] = useState({ visible: false, title: '', content: '' });
  const [dataLoaded, setDataLoaded] = useState(false);
  const [trainingExercise, setTrainingExercise] = useState(null);
  const [showChangelog, setShowChangelog] = useState(false);

  const [selectedLanguage, setSelectedLanguage] = useState('english');
  const [characters, setCharacters] = useState([]);
  const [selectedCharacter, setSelectedCharacter] = useState(null);
  const [history, setHistory] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [videoUri, setVideoUri] = useState(null);
  const [currentScript, setCurrentScript] = useState([]);
  const [profileName, setProfileName] = useState('Unnamed Profile');
  const [customScripts, setCustomScripts] = useState([]);
  const [showScriptCreator, setShowScriptCreator] = useState(false);
  const [editingScript, setEditingScript] = useState(null);

  // Community State
  const [communityScripts, setCommunityScripts] = useState([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewScript, setPreviewScript] = useState(null);
  const [loadedUid, setLoadedUid] = useState(null); // Tracks which user the current app state belongs to
  const [showAccountManager, setShowAccountManager] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const lastEnteredPass = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('@vispace_saved_accounts').then(val => {
      if (val) setSavedAccounts(JSON.parse(val));
    });
  }, []);

  useEffect(() => {
    let unsubscribe = () => { };
    if (activeTab === 'characters' && librarySubTab === 'community') {
      setLoadingCommunity(true);
      const q = query(collection(db, 'community_scripts'), orderBy('createdAt', 'desc'));
      unsubscribe = onSnapshot(q, (snapshot) => {
        setCommunityScripts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        setLoadingCommunity(false);
      }, (error) => {
        console.error("Community Feed Error:", error);
        setLoadingCommunity(false);
        if (error.message.includes('index')) {
          Alert.alert('Setup Required', 'The Community Feed needs a Firestore index for "createdAt". Please check your Firebase console.');
        }
      });
    }
    return () => unsubscribe();
  }, [activeTab, librarySubTab]);

  useEffect(() => {
    let unsubscribeSnapshot = null;
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);

      // On ANY auth change (switch or logout), reset local state immediately
      setCharacters([]);
      setHistory([]);
      setFavorites([]);
      setProfileName('Unnamed Profile');
      setCustomScripts([]);
      setDataLoaded(false);
      setLoadedUid(null);

      if (currentUser) {
        // Logged in, verify in Firestore
        const userRef = doc(db, 'users', currentUser.uid);
        unsubscribeSnapshot = onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setAuthStatus(data.status === 'active' ? 'active' : 'pending');
            // Check if post-approval customization is needed
            if (data.status === 'active' && !data.setupComplete) {
              setAuthStatus('customizing');
            }

            // Sync saved accounts list
            setSavedAccounts(prev => {
              const others = prev.filter(a => a.uid !== currentUser.uid);
              const existing = prev.find(a => a.uid === currentUser.uid);

              const newList = [{
                uid: currentUser.uid,
                email: currentUser.email,
                name: data.displayName || 'Unnamed Profile',
                password: lastEnteredPass.current || (existing ? existing.password : null),
                lastUsed: Date.now()
              }, ...others];
              AsyncStorage.setItem('@vispace_saved_accounts', JSON.stringify(newList));
              return newList;
            });
            // Don't clear lastEnteredPass.current here immediately, 
            // as multiple snapshots might fire. It will be overwritten on next login anyway.

          } else {
            setAuthStatus('pending'); // Fallback if doc missing
          }
          setIsAuthLoaded(true); // Data fully loaded
        });
      } else {
        // Logged out
        setAuthStatus('unauthenticated');
        setIsAuthLoaded(true);
        if (unsubscribeSnapshot) unsubscribeSnapshot();
      }
    });
    return () => {
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, []);

  useEffect(() => {
    async function onFetchUpdateAsync() {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch (e) {
        console.log(`Update error: ${e}`);
      }
    }
    if (!__DEV__ && Platform.OS !== 'web') onFetchUpdateAsync();
  }, []);

  // Show changelog popup once per version
  useEffect(() => {
    const checkChangelog = async () => {
      try {
        const lastSeen = await AsyncStorage.getItem('@vispace_last_seen_version');
        if (lastSeen !== CURRENT_VERSION && authStatus === 'active') {
          setShowChangelog(true);
        }
      } catch (e) {
        console.log('Changelog check error:', e);
      }
    };
    if (authStatus === 'active') checkChangelog();
  }, [authStatus]);

  const dismissChangelog = async () => {
    setShowChangelog(false);
    const uid = user?.uid;
    const key = uid ? `@vispace_${uid}_last_seen_version` : '@vispace_last_seen_version';
    await AsyncStorage.setItem(key, CURRENT_VERSION);
  };

  // Android hardware back button handler
  useEffect(() => {
    const backAction = () => {
      if (showSettings) { setShowSettings(false); return true; }
      if (infoModal.visible) { setInfoModal({ ...infoModal, visible: false }); return true; }
      if (showChangelog) { dismissChangelog(); return true; }
      if (trainingExercise) { setTrainingExercise(null); return true; }
      if (activeTab !== 'direct') { setActiveTab('direct'); return true; }
      return false; // Let Android minimize the app
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, [showSettings, infoModal, showChangelog, trainingExercise, activeTab]);

  useEffect(() => {
    if (user && isAuthLoaded && user.uid !== loadedUid) {
      setDataLoaded(false); // Stop saving while we swap
      loadData(user.uid);
    }
  }, [user, isAuthLoaded, loadedUid]);

  useEffect(() => {
    // CRITICAL: Only save if dataLoaded is true AND the current state belongs to the active user
    if (dataLoaded && user && user.uid === loadedUid) {
      saveData(user.uid);
    }
  }, [characters, history, favorites, profileName, customScripts, dataLoaded, user, loadedUid]);

  const loadData = async (uid) => {
    try {
      const keys = getStorageKeys(uid);
      const results = await Promise.all([
        AsyncStorage.getItem(keys.CHARACTERS),
        AsyncStorage.getItem(keys.HISTORY),
        AsyncStorage.getItem(keys.FAVORITES),
        AsyncStorage.getItem(keys.PROFILE_NAME),
        AsyncStorage.getItem(keys.CUSTOM_SCRIPTS)
      ]);

      // Migration check: If all user-specific keys are empty, try to load from legacy keys
      const migrationDone = await AsyncStorage.getItem(MIGRATION_DONE_KEY);

      if (results.every(r => r === null) && !migrationDone) {
        const legacyResults = await Promise.all([
          AsyncStorage.getItem(LEGACY_KEYS.CHARACTERS),
          AsyncStorage.getItem(LEGACY_KEYS.HISTORY),
          AsyncStorage.getItem(LEGACY_KEYS.FAVORITES),
          AsyncStorage.getItem(LEGACY_KEYS.PROFILE_NAME),
          AsyncStorage.getItem(LEGACY_KEYS.CUSTOM_SCRIPTS)
        ]);

        if (legacyResults.some(r => r !== null)) {
          console.log("Migrating legacy data to user:", uid);
          if (legacyResults[0]) setCharacters(JSON.parse(legacyResults[0]));
          if (legacyResults[1]) setHistory(JSON.parse(legacyResults[1]));
          if (legacyResults[2]) setFavorites(JSON.parse(legacyResults[2]));
          if (legacyResults[3]) setProfileName(legacyResults[3]);
          if (legacyResults[4]) setCustomScripts(JSON.parse(legacyResults[4]));

          await AsyncStorage.setItem(MIGRATION_DONE_KEY, 'true'); // Flag as done device-wide
          // CLEANUP: Delete legacy keys so they aren't migrated to other accounts
          AsyncStorage.multiRemove([
            LEGACY_KEYS.CHARACTERS,
            LEGACY_KEYS.HISTORY,
            LEGACY_KEYS.FAVORITES,
            LEGACY_KEYS.PROFILE_NAME,
            LEGACY_KEYS.CUSTOM_SCRIPTS,
            '@vispace_profile_image',
            '@vispace_last_seen_version'
          ]).catch(e => console.log("Cleanup error:", e));

          setLoadedUid(uid); // Mark as loaded for this user
          setDataLoaded(true);
          return; // saveData will handle writing these to the new keys
        } else {
          // If legacy was checked but found empty, mark migration as done anyway
          await AsyncStorage.setItem(MIGRATION_DONE_KEY, 'true');
        }
      }

      if (results[0]) setCharacters(JSON.parse(results[0])); else setCharacters([]);
      if (results[1]) setHistory(JSON.parse(results[1])); else setHistory([]);
      if (results[2]) setFavorites(JSON.parse(results[2])); else setFavorites([]);
      if (results[3]) setProfileName(results[3]); else setProfileName('Unnamed Profile');
      if (results[4]) setCustomScripts(JSON.parse(results[4])); else setCustomScripts([]);

      setLoadedUid(uid); // Mark as loaded for this user
      setDataLoaded(true);
    } catch (e) {
      console.log('Load error:', e);
      setDataLoaded(true);
    }
  };

  const saveData = async (uid) => {
    try {
      const keys = getStorageKeys(uid);
      await Promise.all([
        AsyncStorage.setItem(keys.CHARACTERS, JSON.stringify(characters)),
        AsyncStorage.setItem(keys.HISTORY, JSON.stringify(history)),
        AsyncStorage.setItem(keys.FAVORITES, JSON.stringify(favorites)),
        AsyncStorage.setItem(keys.PROFILE_NAME, profileName),
        AsyncStorage.setItem(keys.CUSTOM_SCRIPTS, JSON.stringify(customScripts))
      ]);
    } catch (e) {
      console.log('Save error:', e);
    }
  };

  const handleCreateScript = () => {
    setEditingScript(null);
    setShowScriptCreator(true);
  };

  const handleEditScript = (script) => {
    setEditingScript(script);
    setShowScriptCreator(true);
  };

  const saveCustomScript = (newScript) => {
    setCustomScripts(prev => {
      const idx = prev.findIndex(s => s.id === newScript.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = newScript;
        return updated;
      }
      return [...prev, newScript];
    });
  };

  const handleDeleteCustomScript = (scriptId) => {
    Alert.alert('Delete Script', 'Permanently delete this custom script?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setCustomScripts(prev => prev.filter(s => s.id !== scriptId)) }
    ]);
  };

  const handleShareToCommunity = async (script) => {
    if (!user) return;
    setUploading(true);

    const uploadToCloudinary = async (uri, resourceType = 'image') => {
      const formData = new FormData();
      formData.append('file', {
        uri: uri,
        type: resourceType === 'image' ? 'image/jpeg' : 'audio/m4a',
        name: resourceType === 'image' ? 'upload.jpg' : 'upload.m4a'
      });
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      formData.append('folder', 'vi_space_community');

      const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/upload`, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'Cloudinary upload failed');
      }

      const data = await response.json();
      return data.secure_url;
    };

    try {
      let imageUrl = null;
      if (script.imageUri) {
        imageUrl = await uploadToCloudinary(script.imageUri, 'image');
      }

      const processedLines = await Promise.all(script.lines.map(async (line, index) => {
        let audioUrl = null;
        if (line.audioUri) {
          audioUrl = await uploadToCloudinary(line.audioUri, 'video'); // Cloudinary uses 'video' for audio files
        }
        return { text: line.text, audioUrl };
      }));

      await addDoc(collection(db, 'community_scripts'), {
        authorId: user.uid,
        authorName: profileName || 'Anonymous',
        name: script.name,
        imageUri: imageUrl,
        lines: processedLines,
        createdAt: serverTimestamp(),
        likesCount: 0,
        likedBy: []
      });
      Alert.alert('Success', 'Script shared to community!');
      setLibrarySubTab('community');
    } catch (e) {
      console.error("Share Error:", e);
      Alert.alert('Sharing Error', e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleLikeCommunityScript = async (id) => {
    if (!user) return;
    try {
      const scriptRef = doc(db, 'community_scripts', id);
      const script = communityScripts.find(s => s.id === id);
      const likedBy = script.likedBy || [];
      const hasLiked = likedBy.includes(user.uid);

      if (hasLiked) {
        await updateDoc(scriptRef, {
          likedBy: likedBy.filter(uid => uid !== user.uid),
          likesCount: increment(-1)
        });
      } else {
        await updateDoc(scriptRef, {
          likedBy: [...likedBy, user.uid],
          likesCount: increment(1)
        });
      }
    } catch (e) {
      console.error("Like Error:", e);
      Alert.alert('Like Error', 'Failed to update like. Please check your Firestore security rules or connection.');
    }
  };

  const handleCommentCommunityScript = async (id, text) => {
    if (!user || !text.trim()) return;
    try {
      await addDoc(collection(db, 'community_scripts', id, 'comments'), {
        authorId: user.uid,
        authorName: profileName || 'Anonymous',
        text: text.trim(),
        createdAt: serverTimestamp()
      });
    } catch (e) {
      console.error("Comment Error:", e);
      Alert.alert('Comment Error', 'Failed to post comment. Please check your Firestore security rules or connection.');
    }
  };

  const handleDeleteCommunityScript = async (id) => {
    // Permission check
    // Logic: Admin email OR current user is author.
    // Since we handle UI visibility, here we just do a basic check (or rely on UI).
    // Firestore security rules should truly enforce this, but for now app-side check:
    const script = communityScripts.find(s => s.id === id);
    if (!script) return;

    const isAdmin = user && user.email === 'karlthewinner@gmail.com';
    const isAuthor = user && user.uid === script.authorId;

    if (!isAdmin && !isAuthor) {
      Alert.alert('Permission Denied', 'You can only delete your own scripts.');
      return;
    }

    try {
      await deleteDoc(doc(db, 'community_scripts', id));
      Alert.alert('Deleted', 'Script removed.');
    } catch (e) {
      Alert.alert('Error', 'Deletion failed.');
    }
  };


  const handleDownloadScript = (cScript) => {
    const newScript = {
      id: Date.now().toString(),
      name: cScript.name,
      imageUri: cScript.imageUri,
      lines: cScript.lines.map(l => ({
        id: Date.now() + Math.random(),
        text: l.text,
        audioUri: l.audioUrl
      })),
      isCustom: true,
      originalAuthor: cScript.authorName
    };
    saveCustomScript(newScript);
    Alert.alert('Downloaded', 'Added to your Custom Scripts!');
    setLibrarySubTab('custom');
  };

  const pickMedia = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: 'video/*' });
      if (!r.canceled) setVideoUri(r.assets[0].uri);
    } catch (e) {
      Alert.alert('Error', 'Failed to pick media: ' + e.message);
    }
  };

  const handleReviewHistoryItem = (item) => {
    if (item.videoUri) setVideoUri(item.videoUri);
    if (item.script) setCurrentScript(item.script);
    if (item.recordedUri) setRecordedUri(item.recordedUri);
    else setRecordedUri(null); // Clear if no recording
    setActiveTab('direct');
  };

  const handleInfoType = (type) => {
    if (type === 'about') {
      setInfoModal({ visible: true, title: 'About VI SPACE', content: "VI SPACE is a high-performance dubbing suite engineered for the modern voice actor. Powered by React Native and Expo, the application integrates professional tools including the new Deep Analyzer Engine V4." });
    } else {
      setInfoModal({ visible: true, title: 'App Origin', content: "Created by Kouren as a lasting contribution to the creative community, VI SPACE was developed to empower aspiring impersonators and voice artists. Kouren made this tool with the hope that it will help artists hone their skills. A Group One (2026) production." });
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setShowSettings(false);
      // Explicitly clear all local state to prevent "flash" of previous user data
      setCharacters([]);
      setHistory([]);
      setFavorites([]);
      setProfileName('Unnamed Profile');
      setCustomScripts([]);
      setDataLoaded(false);
      setLoadedUid(null);
    } catch (e) {
      Alert.alert('Logout Error', e.message);
    }
  };

  const handleSwitchAccount = async (targetAccount) => {
    try {
      if (targetAccount.uid === user.uid) return;
      if (!targetAccount.password) {
        Alert.alert('Manual Login Required', 'Password not saved for this account. Please log in normally.');
        await signOut(auth);
        setShowAccountManager(false);
        setShowSettings(false);
        return;
      }

      setShowSplash(true); // Fire splash immediately
      setShowAccountManager(false);
      setShowSettings(false);

      await signOut(auth);
      // Wait a bit for state to settle
      setTimeout(async () => {
        try {
          lastEnteredPass.current = targetAccount.password; // Pre-fill for sync
          await signInWithEmailAndPassword(auth, targetAccount.email, targetAccount.password);
        } catch (e) {
          setShowSplash(false);
          Alert.alert('Re-login Required', 'Current saved credentials expired.');
        }
      }, 500);
    } catch (e) {
      Alert.alert('Switch Error', e.message);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    Alert.alert('Delete Account', 'WARNING: This will permanently delete your account and personal library. Your shared scripts will remain but will be anonymized (Ghost Artist). Proceed?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete Forever', style: 'destructive', onPress: async () => {
          try {
            const uid = user.uid;
            // 1. Anonymize community scripts
            const q = query(collection(db, 'community_scripts'), where('authorId', '==', uid));
            const snap = await getDocs(q);
            const batch = writeBatch(db);
            snap.forEach(d => batch.update(d.ref, { authorName: 'Ghost Artist' }));
            await batch.commit();

            // 2. Clear local data
            const keys = Object.values(getStorageKeys(uid));
            await AsyncStorage.multiRemove([...keys, `@vispace_${uid}_profile_image`, `@vispace_${uid}_last_seen_version`]);

            // 3. Wipe Firestore profile
            await deleteDoc(doc(db, 'users', uid));

            // 4. Delete Auth User
            await deleteUser(user);

            // 5. Remove from saved accounts
            setSavedAccounts(prev => {
              const newList = prev.filter(a => a.uid !== uid);
              AsyncStorage.setItem('@vispace_saved_accounts', JSON.stringify(newList));
              return newList;
            });

            Alert.alert('Success', 'Your account has been deleted.');
          } catch (e) {
            Alert.alert('Deletion Error', e.message + " (You may need to re-authenticate if it's been a while since login)");
          }
        }
      }
    ]);
  };

  if (showSplash) return <SplashScreen onFinish={() => setShowSplash(false)} profileName={profileName} />;
  if (!isAuthLoaded || authStatus === 'loading') {
    return <View style={{ flex: 1, backgroundColor: THEME.bg, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator size="large" color={THEME.primary} /><Text style={{ color: THEME.textMuted, marginTop: 10, fontSize: 12 }}>Connecting to HQ...</Text></View>;
  }
  if (!user) return <AuthScreen onSuccess={(email, pass) => lastEnteredPass.current = pass} />;
  if (authStatus === 'pending') return <ApprovalScreen user={user} />;
  if (authStatus === 'customizing') return <CustomizationScreen user={user} onComplete={() => setAuthStatus('active')} />;
  if (trainingExercise) return <ExercisePlayer exercise={trainingExercise} onClose={() => setTrainingExercise(null)} />;

  return (
    <SafeAreaView style={[styles.container, isReadersMode && { backgroundColor: '#000' }]}>
      <StatusBar barStyle="light-content" translucent />
      <ScriptPreview
        visible={previewScript !== null}
        onClose={() => setPreviewScript(null)}
        script={previewScript}
        onDownload={handleDownloadScript}
        onLike={handleLikeCommunityScript}
        onComment={handleCommentCommunityScript}
        user={user}
      />
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>VI SPACE</Text>
          <View style={styles.engineBadge}><Zap color={THEME.primary} size={10} /><Text style={styles.engineBadgeText}>HYBRID SCAN V4 ACTIVE</Text></View>
        </View>
        <TouchableOpacity style={styles.settingsBtn} onPress={() => setShowSettings(true)}><Settings color={THEME.primary} size={22} /></TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {renderTabContent(activeTab, {
          videoUri, pickMedia, currentScript, readersMode: isReadersMode,
          selectedLanguage, setSelectedLanguage,
          characters, setCharacters, selectChar: setSelectedCharacter, selectedChar: selectedCharacter,
          history, setHistory, favorites, setFavorites, profileName, setProfileName,
          onReviewItem: handleReviewHistoryItem,
          activeSubTab: librarySubTab, setSubTab: setLibrarySubTab,
          setTrainingExercise, customScripts, user, isLoadingCommunity: loadingCommunity, communityScripts,
          onAddScript: handleCreateScript, onEditScript: handleEditScript,
          onShare: handleShareToCommunity, onDownload: handleDownloadScript, onDeleteCommunity: handleDeleteCommunityScript,
          onDeleteCustom: handleDeleteCustomScript, onPreview: setPreviewScript
        })}
      </View>

      {!selectedCharacter && (
        <View style={styles.tabNav}>
          <TabItem icon={Play} label="Session" active={activeTab === 'direct'} onPress={() => setActiveTab('direct')} />
          <TabItem icon={Zap} label="Warmups" active={activeTab === 'warmups'} onPress={() => setActiveTab('warmups')} />
          <TabItem icon={BookOpen} label="Library" active={activeTab === 'characters'} onPress={() => setActiveTab('characters')} />
          <TabItem icon={History} label="History" active={activeTab === 'history'} onPress={() => setActiveTab('history')} />
          <TabItem icon={User} label="Profile" active={activeTab === 'profile'} onPress={() => setActiveTab('profile')} />
        </View>
      )}

      <Modal visible={showSettings} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>System Settings</Text>
              <TouchableOpacity onPress={() => setShowSettings(false)}><X color="#fff" size={24} /></TouchableOpacity>
            </View>
            <View style={styles.settingRow}>
              <View><Text style={styles.setName}>Readers Mode</Text><Text style={styles.setSub}>High-Visibility Text</Text></View>
              <TouchableOpacity style={[styles.toggle, isReadersMode && styles.toggleOn]} onPress={() => setIsReadersMode(!isReadersMode)}><View style={[styles.dot, isReadersMode && styles.dotOn]} /></TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.setLink} onPress={() => setShowAccountManager(true)}><View style={styles.linkIcon}><Users color={THEME.primary} size={18} /></View><Text style={styles.linkText}>Account Management</Text><ChevronRight color="#444" /></TouchableOpacity>
            <TouchableOpacity style={styles.setLink} onPress={() => handleInfoType('about')}><View style={styles.linkIcon}><Info color={THEME.primary} size={18} /></View><Text style={styles.linkText}>About VI SPACE</Text><ChevronRight color="#444" /></TouchableOpacity>
            <TouchableOpacity style={styles.setLink} onPress={() => handleInfoType('origin')}><View style={styles.linkIcon}><Globe color={THEME.primary} size={18} /></View><Text style={styles.linkText}>App Origin</Text><ChevronRight color="#444" /></TouchableOpacity>
            <TouchableOpacity style={styles.setLink} onPress={() => Linking.openURL('https://www.tiktok.com/@bibibuii_kouren')}><View style={styles.linkIcon}><MessageSquare color="#fe2c55" size={18} /></View><Text style={styles.linkText}>Feedback & Contact</Text><ChevronRight color="#444" /></TouchableOpacity>
            <TouchableOpacity style={styles.setLink} onPress={handleLogout}>
              <View style={styles.linkIcon}><LogOut color="#ff4444" size={18} /></View>
              <Text style={[styles.linkText, { color: '#ff4444' }]}>Logout</Text>
              <ChevronRight color="#444" />
            </TouchableOpacity>
            <Text style={styles.footerInfo}>VERSION: {CURRENT_VERSION} • © 2026 GROUP ONE</Text>
          </View>
        </View>
      </Modal>

      <Modal visible={infoModal.visible} animationType="fade" transparent>
        <View style={styles.modalBg}>
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>{infoModal.title}</Text>
            <ScrollView style={{ maxHeight: 400 }}><Text style={styles.infoContent}>{infoModal.content}</Text></ScrollView>
            <TouchableOpacity style={styles.infoClose} onPress={() => setInfoModal({ ...infoModal, visible: false })}><Text style={styles.infoCloseText}>Close Information</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showChangelog} animationType="fade" transparent>
        <View style={styles.modalBg}>
          <View style={styles.changelogBox}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 5 }}>
              <Zap color={THEME.primary} size={20} />
              <Text style={{ color: THEME.primary, fontSize: 11, fontWeight: '900', marginLeft: 8, letterSpacing: 1 }}>WHAT'S NEW</Text>
            </View>
            <Text style={styles.changelogTitle}>Version {CHANGELOG[0].version}</Text>
            <Text style={{ color: '#555', fontSize: 11, marginBottom: 15 }}>{CHANGELOG[0].date}</Text>
            <ScrollView style={{ maxHeight: 300 }}>
              {CHANGELOG[0].changes.map((change, i) => (
                <View key={i} style={{ flexDirection: 'row', marginBottom: 10, paddingRight: 10 }}>
                  <Text style={{ color: THEME.primary, fontSize: 14, marginRight: 10, marginTop: 1 }}>•</Text>
                  <Text style={{ color: '#ccc', fontSize: 13, lineHeight: 20, flex: 1 }}>{change}</Text>
                </View>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.changelogBtn} onPress={dismissChangelog}>
              <Text style={{ color: '#000', fontWeight: '900', fontSize: 14 }}>Got it!</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>


      <Modal visible={showAccountManager} animationType="slide" transparent>
        <View style={styles.modalBg}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Account Central</Text>
              <TouchableOpacity onPress={() => setShowAccountManager(false)}><X color="#fff" size={24} /></TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 300 }}>
              {savedAccounts.map((acc, idx) => (
                <TouchableOpacity key={acc.uid} style={[styles.setLink, idx === 0 && { borderLeftWidth: 3, borderLeftColor: THEME.primary }]} onPress={() => handleSwitchAccount(acc)}>
                  <View style={styles.linkIcon}><User color={idx === 0 ? THEME.primary : "#fff"} size={18} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.linkText, idx === 0 && { fontWeight: '900' }]}>{acc.name}</Text>
                    <Text style={{ color: THEME.textMuted, fontSize: 10 }}>{acc.email}</Text>
                  </View>
                  {idx === 0 && <Text style={{ color: THEME.primary, fontSize: 10, fontWeight: '700' }}>ACTIVE</Text>}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={[styles.setLink, { marginTop: 20 }]} onPress={handleDeleteAccount}>
              <View style={styles.linkIcon}><Trash2 color="#ff4444" size={18} /></View>
              <Text style={[styles.linkText, { color: '#ff4444' }]}>Delete Current Account</Text>
            </TouchableOpacity>
            <Text style={styles.footerInfo}>MANAGE YOUR SESSIONS SECURELY</Text>
          </View>
        </View>
      </Modal>

      <ScriptCreator
        visible={showScriptCreator}
        onClose={() => setShowScriptCreator(false)}
        onSave={saveCustomScript}
        initialData={editingScript}
      />
    </SafeAreaView >
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 60, paddingBottom: 20 },
  headerTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 1 },
  engineBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  engineBadgeText: { color: THEME.primary, fontSize: 9, fontWeight: '800' },
  settingsBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: THEME.surface, justifyContent: 'center', alignItems: 'center' },
  tabContent: { flex: 1, paddingHorizontal: 20 },
  tabTitle: { color: '#fff', fontSize: 28, fontWeight: '900', marginVertical: 20 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: THEME.primary, justifyContent: 'center', alignItems: 'center' },
  engineBox: { backgroundColor: THEME.surface, padding: 20, borderRadius: 20, borderLeftWidth: 3, borderLeftColor: THEME.primary, marginBottom: 20 },
  engineBoxTitle: { color: THEME.primary, fontWeight: '900', fontSize: 13, textTransform: 'uppercase', marginBottom: 8 },
  videoContainer: { width: '100%', aspectRatio: 16 / 9, borderRadius: 20, overflow: 'hidden', backgroundColor: '#000', marginBottom: 20 },
  vidFull: { width: '100%', height: '100%' },
  videoOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 30 },
  videoControlBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  videoControlBtnMain: { width: 64, height: 64, borderRadius: 32, backgroundColor: THEME.primary, justifyContent: 'center', alignItems: 'center' },
  bigCard: { width: '100%', aspectRatio: 16 / 9, backgroundColor: THEME.surface, borderRadius: 20, borderStyle: 'dashed', borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  cardTxt: { color: '#666', marginTop: 15, fontWeight: '700' },
  line: { padding: 15, backgroundColor: THEME.surface, borderRadius: 12, marginBottom: 10 },
  lineReaders: { backgroundColor: '#111', padding: 20 },
  lText: { color: '#fff', fontSize: 15, lineHeight: 22 },
  lTextReaders: { fontSize: 22, fontWeight: '700' },
  lRom: { color: THEME.primary, fontSize: 11, marginTop: 4, fontWeight: '600' },
  exerciseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15 },
  exerciseCard: { width: (width - 55) / 2, backgroundColor: THEME.surface, padding: 20, borderRadius: 22, borderBottomWidth: 2, borderBottomColor: 'rgba(255,255,255,0.05)' },
  exIconCircle: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  exTitle: { color: '#fff', fontWeight: '800', fontSize: 15 },
  exSub: { color: '#555', fontSize: 11, marginTop: 2 },
  subTabNav: { flexDirection: 'row', backgroundColor: THEME.surface, borderRadius: 12, padding: 4, marginBottom: 20 },
  subTabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  subTabActive: { backgroundColor: THEME.primary },
  subTabText: { color: '#666', fontSize: 11, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15, paddingBottom: 100 },
  gridItem: { width: (width - 55) / 2, marginBottom: 10 },
  gridImage: { width: '100%', aspectRatio: 1, borderRadius: 20, backgroundColor: THEME.surface, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  gridImageFull: { width: '100%', height: '100%' },
  histItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: THEME.surface, padding: 15, borderRadius: 15, marginBottom: 10 },
  histIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(0,242,255,0.05)', justifyContent: 'center', alignItems: 'center' },
  reviewBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,242,255,0.1)', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  reviewText: { color: THEME.primary, fontSize: 11, fontWeight: '700' },
  profileCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: THEME.surface, borderWidth: 2, borderColor: THEME.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  profNameInput: { color: '#fff', fontSize: 20, fontWeight: '900', padding: 10 },
  statLine: { padding: 15, backgroundColor: THEME.surface, borderRadius: 12, marginVertical: 10, alignItems: 'center' },
  statLabel: { color: THEME.primary, fontWeight: '900', fontSize: 13 },
  pickerWrap: { backgroundColor: THEME.surface, borderRadius: 12, marginVertical: 10, overflow: 'hidden' },
  tabNav: { position: 'absolute', bottom: 30, left: 20, right: 20, height: 70, backgroundColor: 'rgba(10,10,20,0.95)', borderRadius: 35, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  navItem: { alignItems: 'center', gap: 4 },
  navLab: { color: '#444', fontSize: 10, fontWeight: '700' },
  splashContainer: { flex: 1, backgroundColor: THEME.bg, justifyContent: 'center', alignItems: 'center' },
  logoCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: THEME.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  logoText: { color: '#000', fontSize: 32, fontWeight: '900' },
  splashTitle: { color: '#fff', fontSize: 24, fontWeight: '900', letterSpacing: 2 },
  splashSubtitle: { color: THEME.textMuted, fontSize: 12, marginTop: 10 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 30, paddingBottom: 50 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 },
  sheetTitle: { color: '#fff', fontSize: 20, fontWeight: '900' },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  setName: { color: '#fff', fontWeight: '700', fontSize: 15 },
  setSub: { color: '#555', fontSize: 11, marginTop: 2 },
  setLink: { flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 15 },
  linkIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: THEME.surface, justifyContent: 'center', alignItems: 'center' },
  linkText: { flex: 1, color: '#fff', fontWeight: '600' },
  toggle: { width: 50, height: 28, borderRadius: 14, backgroundColor: '#222', padding: 4 },
  toggleOn: { backgroundColor: THEME.primary },
  dot: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#444' },
  dotOn: { marginLeft: 22, backgroundColor: '#000' },
  footerInfo: { color: '#333', fontSize: 10, textAlign: 'center', marginTop: 30, fontWeight: '800' },
  emptyState: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#fff', fontWeight: '700', marginTop: 15 },
  emptySubtext: { color: '#444', fontSize: 12, marginTop: 5 },
  infoBox: { backgroundColor: '#111', margin: 20, borderRadius: 25, padding: 25, borderTopWidth: 4, borderTopColor: THEME.primary },
  infoTitle: { color: THEME.primary, fontSize: 22, fontWeight: '900', marginBottom: 15 },
  infoContent: { color: '#ccc', lineHeight: 24, fontSize: 14 },
  infoClose: { backgroundColor: THEME.primary, padding: 15, borderRadius: 15, marginTop: 20, alignItems: 'center' },
  infoCloseText: { color: '#000', fontWeight: '900' },
  changelogBox: { backgroundColor: '#111', margin: 20, borderRadius: 25, padding: 25, borderTopWidth: 4, borderTopColor: THEME.primary },
  changelogTitle: { color: '#fff', fontSize: 22, fontWeight: '900', marginBottom: 2 },
  changelogBtn: { backgroundColor: THEME.primary, padding: 15, borderRadius: 15, marginTop: 20, alignItems: 'center' },
});
