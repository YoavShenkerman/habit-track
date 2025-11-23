import React, { useCallback, useState } from "react";
import {
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
    TouchableOpacity,
    FlatList,
    Alert,
    Share,
    RefreshControl
} from "react-native";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
import api from "@/app/services/api";

interface GroupDetail {
    id: number;
    name: string;
    code: string;
    habit: {
        name: string;
        unit: string;
        target: number;
        frequency_per_week: number;
    };
    admin_id: number
}

interface LeaderboardEntry {
    user_id: number;
    user_name: string;
    monthly_log_sum: number;
}

export default function GroupDashboard() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [group, setGroup] = useState<GroupDetail | null>(null);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

    // --- State חדש ללוגים האישיים ---
    const [myLogs, setMyLogs] = useState<any[]>([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentUserId, setCurrentUserId] = useState<number | null>(null);

    const fetchData = async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");
            if (token) {
                const decoded: any = jwtDecode(token);
                setCurrentUserId(decoded.user_id);
            }

            // --- הבאת כל הנתונים במקביל (כולל הלוגים האישיים) ---
            const [groupRes, boardRes, logsRes] = await Promise.all([
                api.get<GroupDetail>(`/groups/${id}`),
                api.get<{ leaderboard: LeaderboardEntry[] }>(`/groups/${id}/leaderboard/monthly`),
                api.get<any[]>(`/group_habit_logs/${id}`) // <--- נתיב חדש
            ]);

            setGroup(groupRes.data);
            setLeaderboard(boardRes.data.leaderboard);
            setMyLogs(logsRes.data);

        } catch (error) {
            console.log("Error loading group", error);
            Alert.alert("Error", "Failed to load group data");
            router.back();
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchData();
        }, [id])
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const copyCodeToClipboard = async () => {
        if (group?.code) {
            await Clipboard.setStringAsync(group.code);
            Alert.alert("Copied!", "Group code copied to clipboard.");
        }
    };

    const shareGroup = async () => {
        if (!group) return;
        try {
            await Share.share({
                message: `Join my group "${group.name}" on Habit Tracker! Use code: ${group.code}`,
            });
        } catch (error) {
            console.log(error);
        }
    };

    const handleLeaveGroup = async () => {
        Alert.alert(
            "Leave Group",
            "Are you sure you want to leave this group?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Leave",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await api.post(`/groups/${id}/leave`);
                            router.replace("/groups");
                        } catch (error: any) {
                            const msg = error.response?.data?.detail || "Failed to leave group";
                            Alert.alert("Error", msg);
                        }
                    }
                }
            ]
        );
    };

    const handleDeleteGroup = async () => {
        Alert.alert(
            "Delete Group",
            "Are you sure? This will delete the group and all logs for everyone. This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete Group",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await api.delete(`/groups/${id}`);
                            Alert.alert("Deleted", "Group has been deleted.");
                            router.replace("/groups");
                        } catch (error: any) {
                            Alert.alert("Error", "Failed to delete group");
                        }
                    }
                }
            ]
        );
    };

    const renderLeaderboardItem = ({ item, index }: { item: LeaderboardEntry, index: number }) => {
        let rankIcon = null;
        if (index === 0) rankIcon = "🥇";
        else if (index === 1) rankIcon = "🥈";
        else if (index === 2) rankIcon = "🥉";
        else rankIcon = `${index + 1}.`;

        return (
            <View style={styles.leaderboardRow}>
                <View style={styles.rankContainer}>
                    <Text style={styles.rankText}>{rankIcon}</Text>
                    <Text style={styles.memberName}>{item.user_name}</Text>
                </View>
                <Text style={styles.scoreText}>
                    {item.monthly_log_sum} {group?.habit.unit === 'time' ? 'mins' : 'reps'}
                </Text>
            </View>
        );
    };

    if (loading && !refreshing) return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 40 }} />;
    if (!group) return null;

    const isAdmin = currentUserId === group.admin_id;

    return (
        <View style={styles.container}>
            {/* Header Section */}
            <View style={styles.header}>
                <View style={styles.headerTopRow}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    {isAdmin && (
                        <TouchableOpacity onPress={() => router.push(`/groups/${id}/edit`)}>
                            <Ionicons name="create-outline" size={24} color="#2e78b7" />
                        </TouchableOpacity>
                    )}
                </View>

                <TouchableOpacity style={styles.codeContainer} onPress={copyCodeToClipboard}>
                    <Text style={styles.codeLabel}>CODE:</Text>
                    <Text style={styles.codeText}>{group.code}</Text>
                    <Ionicons name="copy-outline" size={16} color="#2e78b7" style={{ marginLeft: 5 }} />
                </TouchableOpacity>

                <View style={styles.headerActions}>
                    <TouchableOpacity onPress={shareGroup} style={styles.headerActionBtn}>
                        <Ionicons name="share-social-outline" size={18} color="#2e78b7" />
                        <Text style={styles.headerActionText}>Share</Text>
                    </TouchableOpacity>

                    <View style={styles.separator} />

                    <TouchableOpacity
                        onPress={() => router.push(`/groups/${id}/members`)}
                        style={styles.headerActionBtn}
                    >
                        <Ionicons name="people-outline" size={18} color="#2e78b7" />
                        <Text style={styles.headerActionText}>Members</Text>
                    </TouchableOpacity>

                    {/* ------------- כפתור ניהול בקשות לאדמין ------------- */}
                    {isAdmin && (
                        <>
                            <View style={styles.separator} />
                            <TouchableOpacity
                                onPress={() => router.push(`/groups/${id}/requests`)}
                                style={styles.headerActionBtn}
                            >
                                <Ionicons name="person-add-outline" size={18} color="#2e78b7" />
                                <Text style={styles.headerActionText}>Requests</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>

            {/* Habit Challenge Card */}
            <View style={styles.habitCard}>
                <Text style={styles.cardTitle}>The Challenge</Text>
                <Text style={styles.habitName}>{group.habit.name}</Text>
                <Text style={styles.habitDetail}>
                    Goal: {group.habit.target} {group.habit.unit === "time"? "minutes":"reps"} / {group.habit.frequency_per_week}x week
                </Text>

                <TouchableOpacity
                    style={styles.logButton}
                    onPress={() => router.push(`/groups/${id}/add_log`)}
                >
                    <Text style={styles.logButtonText}>+ Add Progress Log</Text>
                </TouchableOpacity>
            </View>

            {/* --- New Section: My Personal Progress --- */}
            <View style={styles.sectionContainer}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <Text style={styles.sectionTitle}>My Progress (Last 14 Days)</Text>
                    <TouchableOpacity onPress={() => router.push(`/groups/${id}/history`)}>
                        <Text style={{ color: "#2e78b7", fontWeight: "bold" }}>View All & Edit</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.recentLogsRow}>
                    {/* Render dots for last 14 days */}
                    {Array.from({ length: 14 }).map((_, i) => {
                        const date = new Date();
                        date.setDate(date.getDate() - (13 - i)); // ממינוס 13 עד היום
                        const dateStr = date.toISOString().split('T')[0];

                        // בדיקה אם קיים לוג בתאריך הזה בלוגים שלי
                        // שים לב: זה מניח שהפורמט מהשרת הוא YYYY-MM-DD ב-date, או התחלה של created_at
                        const hasLog = myLogs.some(log => {
                            const logDate = log.date ? log.date.split('T')[0] : "";
                            return logDate === dateStr;
                        });

                        const isToday = i === 13;

                        return (
                            <View key={i} style={{ alignItems: "center", width: 20 }}>
                                <View style={[
                                    styles.dayDot,
                                    hasLog ? { backgroundColor: "#4CAF50" } : { backgroundColor: "#ddd" },
                                    isToday && { borderWidth: 2, borderColor: "#333" }
                                ]} />
                                <Text style={{ fontSize: 8, color: "#666", marginTop: 2 }}>
                                    {date.getDate()}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            </View>

            {/* Leaderboard */}
            <View style={styles.leaderboardContainer}>
                <Text style={styles.sectionTitle}>🏆 Monthly Leaderboard</Text>
                <FlatList
                    data={leaderboard}
                    keyExtractor={(item) => item.user_id.toString()}
                    renderItem={renderLeaderboardItem}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    ListEmptyComponent={<Text style={styles.emptyText}>No activity yet this month.</Text>}
                />
            </View>

            {/* Footer Actions */}
            <View style={styles.footer}>
                {isAdmin ? (
                    <TouchableOpacity onPress={handleDeleteGroup} style={styles.deleteGroupBtn}>
                        <Ionicons name="trash-outline" size={18} color="white" />
                        <Text style={styles.deleteGroupText}>Delete Group</Text>
                    </TouchableOpacity>
                ) : (
                    <TouchableOpacity onPress={handleLeaveGroup}>
                        <Text style={styles.leaveText}>Leave Group</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#f5f5f5" },

    // Header
    header: {
        backgroundColor: "white",
        padding: 20,
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: "#eee"
    },
    headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 5 },
    groupName: { fontSize: 26, fontWeight: "bold", color: "#333" },

    codeContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#e3f2fd",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 15
    },
    codeLabel: { fontSize: 12, color: "#666", marginRight: 5 },
    codeText: { fontSize: 16, fontWeight: "bold", color: "#2e78b7", letterSpacing: 1 },

    headerActions: { flexDirection: 'row', alignItems: 'center' },
    headerActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 5 },
    headerActionText: { color: "#2e78b7", fontWeight: "600" },
    separator: { width: 1, height: 15, backgroundColor: "#ccc", marginHorizontal: 15 },

    // Habit Card
    habitCard: { margin: 16, padding: 20, backgroundColor: "white", borderRadius: 12, elevation: 3 },
    cardTitle: { fontSize: 14, color: "#888", fontWeight: "bold", marginBottom: 5, textTransform: "uppercase" },
    habitName: { fontSize: 22, fontWeight: "bold", color: "#333", marginBottom: 5 },
    habitDetail: { fontSize: 16, color: "#555", marginBottom: 15 },
    logButton: { backgroundColor: "#4CAF50", padding: 12, borderRadius: 8, alignItems: "center" },
    logButtonText: { color: "white", fontWeight: "bold", fontSize: 16 },

    // My Progress Styles (New)
    sectionContainer: { marginHorizontal: 16, marginBottom: 20 },
    recentLogsRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8
    },
    dayDot: { width: 12, height: 12, borderRadius: 6, marginBottom: 2 },

    // Leaderboard
    leaderboardContainer: { flex: 1, marginHorizontal: 16 },
    sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 10, color: "#444" },
    leaderboardRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        marginBottom: 8
    },
    rankContainer: { flexDirection: "row", alignItems: "center" },
    rankText: { fontSize: 18, marginRight: 10, width: 30, textAlign: "center" },
    memberName: { fontSize: 16, fontWeight: "500", color: "#333" },
    scoreText: { fontSize: 16, fontWeight: "bold", color: "#2e78b7" },
    emptyText: { textAlign: "center", color: "#999", marginTop: 20 },

    // Footer
    footer: { padding: 20, alignItems: "center" },
    leaveText: { color: "red", fontSize: 16, fontWeight: "600" },
    deleteGroupBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#E53935',
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: 8
    },
    deleteGroupText: { color: "white", fontWeight: "bold", marginLeft: 5 }
});