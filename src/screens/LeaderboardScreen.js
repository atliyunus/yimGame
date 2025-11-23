import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Dimensions, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const { width } = Dimensions.get('window');

// Demo Arkadaşlar Verisi (Gerçek bir backend olmadığı için)
const MOCK_FRIENDS = [
    { id: 'f1', name: 'Ayşe Y.', score: 2450, rank: 1, avatar: null },
    { id: 'f2', name: 'Mehmet K.', score: 1890, rank: 2, avatar: null },
    { id: 'f3', name: 'Sen', score: 1200, rank: 3, isMe: true }, // Kullanıcı
    { id: 'f4', name: 'Canan B.', score: 950, rank: 4, avatar: null },
];

export default function LeaderboardScreen({ route, navigation }) {
    // route.params.game ile hangi oyundan geldiğimizi anlıyoruz (Örn: 'Tango' veya 'Sudoku')
    const { game } = route.params || { game: 'Genel' };
    
    const [activeTab, setActiveTab] = useState('general'); // 'general' | 'friends'
    const [data, setData] = useState([]);
    const [userRank, setUserRank] = useState(null);

    useEffect(() => {
        loadLeaderboard();
    }, [activeTab]);

    const loadLeaderboard = async () => {
        if (activeTab === 'friends') {
            // Arkadaş listesi simülasyonu
            setData(MOCK_FRIENDS);
            return;
        }

        // Genel Sıralama (Local Storage'dan gelen veriler)
        try {
            const storageKey = `leaderboard_${game.toLowerCase()}`; // leaderboard_tango
            const json = await AsyncStorage.getItem(storageKey);
            let records = json ? JSON.parse(json) : [];

            // Eğer boşsa demo veriler ekle ki boş görünmesin
            if (records.length === 0) {
                records = [
                    { id: 'd1', name: 'Sistem Bot', score: 1500, date: 'Bugün' },
                    { id: 'd2', name: 'Misafir Oyuncu', score: 1200, date: 'Dün' }
                ];
            }

            setData(records);
        } catch (e) {
            console.error("Leaderboard load error", e);
        }
    };

    const renderItem = ({ item, index }) => {
        const isTop3 = index < 3;
        const rankColor = index === 0 ? '#FFD700' : index === 1 ? '#C0C0C0' : index === 2 ? '#CD7F32' : '#64748B';
        
        return (
            <View style={[styles.rankItem, item.isMe && styles.myRankItem]}>
                <View style={styles.rankIndex}>
                    {isTop3 ? (
                        <Ionicons name="trophy" size={24} color={rankColor} />
                    ) : (
                        <Text style={styles.rankText}>{index + 1}</Text>
                    )}
                </View>
                
                <View style={styles.userInfo}>
                    <Text style={[styles.userName, item.isMe && {color: '#6C5CE7'}]}>{item.name}</Text>
                    <Text style={styles.userDate}>{item.date || 'Skor'}</Text>
                </View>

                <View style={styles.scoreBadge}>
                    <Text style={styles.scoreText}>{item.score}</Text>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#1E293B" />
                </TouchableOpacity>
                <Text style={styles.title}>{game} Sıralaması</Text>
                <View style={{width: 40}} /> 
            </View>

            {/* Tabs */}
            <View style={styles.tabContainer}>
                <TouchableOpacity 
                    style={[styles.tab, activeTab === 'general' && styles.activeTab]} 
                    onPress={() => setActiveTab('general')}>
                    <Text style={[styles.tabText, activeTab === 'general' && styles.activeTabText]}>Genel</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                    style={[styles.tab, activeTab === 'friends' && styles.activeTab]} 
                    onPress={() => setActiveTab('friends')}>
                    <Text style={[styles.tabText, activeTab === 'friends' && styles.activeTabText]}>Arkadaşlar</Text>
                </TouchableOpacity>
            </View>

            {/* List */}
            <FlatList
                data={data}
                renderItem={renderItem}
                keyExtractor={(item) => item.id.toString()}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                    <View style={styles.emptyBox}>
                        <Text style={styles.emptyText}>Henüz skor kaydedilmemiş.</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8F9FD', paddingTop: 50 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 20 },
    backBtn: { padding: 8, backgroundColor: '#FFF', borderRadius: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, elevation: 2 },
    title: { fontSize: 20, fontWeight: '800', color: '#1E293B' },
    
    tabContainer: { flexDirection: 'row', marginHorizontal: 20, backgroundColor: '#E2E8F0', borderRadius: 16, padding: 4, marginBottom: 20 },
    tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 12 },
    activeTab: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
    tabText: { fontWeight: '600', color: '#64748B' },
    activeTabText: { color: '#1E293B', fontWeight: 'bold' },

    listContent: { paddingHorizontal: 20, paddingBottom: 40 },
    rankItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 15, borderRadius: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 5, elevation: 1 },
    myRankItem: { borderWidth: 1, borderColor: '#6C5CE7', backgroundColor: '#F5F3FF' },
    
    rankIndex: { width: 40, alignItems: 'center', justifyContent: 'center' },
    rankText: { fontSize: 18, fontWeight: 'bold', color: '#64748B' },
    
    userInfo: { flex: 1, paddingHorizontal: 10 },
    userName: { fontSize: 16, fontWeight: 'bold', color: '#1E293B' },
    userDate: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
    
    scoreBadge: { backgroundColor: '#F1F5F9', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
    scoreText: { fontWeight: '800', color: '#00B894', fontSize: 14 },

    emptyBox: { alignItems: 'center', marginTop: 50 },
    emptyText: { color: '#94A3B8' }
});