import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    TouchableOpacity,
    Alert
} from "react-native";
import {Stack, useLocalSearchParams, useRouter} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { jwtDecode } from "jwt-decode";
import api from "@/app/services/api";

interface User {
    id: number;
    name: string;
    email: string;
}

interface GroupDetail {
    id: number;
    name: string;
    admin_id: number;
}

export default function GroupMembersPage() {
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [members, setMembers] = useState<User[]>([]);
    const [group, setGroup] = useState<GroupDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [currentUserId, setCurrentUserId] = useState<number | null>(null);

    useEffect(() => {
        const loadData = async () => {
            try {
                const token = await SecureStore.getItemAsync("access_token");
                if (token) {
                    const decoded: any = jwtDecode(token);
                    setCurrentUserId(decoded.user_id);
                }

                const [membersRes, groupRes] = await Promise.all([
                    api.get<User[]>(`/groups/${id}/members`),
                    api.get<GroupDetail>(`/groups/${id}`)
                ]);

                setMembers(membersRes.data);
                setGroup(groupRes.data);
            } catch (error) {
                Alert.alert("Error", "Failed to fetch members");
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [id]);

    const handleMemberPress = (member: User) => {
        if (!group || !currentUserId) return;

        const isMeAdmin = group.admin_id === currentUserId;
        const isTargetMe = member.id === currentUserId;

        // Only allow actions if current user is admin and target is not self
        if (!isMeAdmin || isTargetMe) return;

        Alert.alert(
            `Manage ${member.name}`,
            "Choose an action:",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Make Admin",
                    onPress: () => confirmMakeAdmin(member),
                },
                {
                    text: "Remove from Group",
                    style: "destructive",
                    onPress: () => confirmRemoveMember(member),
                },
            ]
        );
    };

    const confirmRemoveMember = (member: User) => {
        Alert.alert(
            "Remove Member",
            `Are you sure you want to remove ${member.name}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await api.post(`/groups/${id}/remove_member`, { user_id: member.id });
                            setMembers(prev => prev.filter(m => m.id !== member.id));
                            Alert.alert("Success", "User removed.");
                        } catch (err) {
                            Alert.alert("Error", "Failed to remove user.");
                        }
                    }
                }
            ]
        );
    };

    const confirmMakeAdmin = (member: User) => {
        Alert.alert(
            "Change Admin",
            `Are you sure you want to promote ${member.name} to Admin?\nYou will lose admin privileges.`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Confirm",
                    onPress: async () => {
                        try {
                            await api.post(`/groups/${id}/change_admin`, { new_admin_id: member.id });
                            Alert.alert("Success", "Admin changed.");
                            router.back();
                        } catch (err) {
                            Alert.alert("Error", "Failed to change admin.");
                        }
                    }
                }
            ]
        );
    };

    const renderItem = ({ item }: { item: User }) => {
        const isAdmin = group?.admin_id === item.id;
        const isMe = currentUserId === item.id;

        const isClickable = group?.admin_id === currentUserId && !isMe;

        return (
            <TouchableOpacity
                style={styles.memberRow}
                onPress={() => handleMemberPress(item)}
                activeOpacity={isClickable ? 0.6 : 1}
                disabled={!isClickable}
            >
                <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>
                        {item.name} {isMe && "(You)"}
                    </Text>
                </View>

                {/* Show admin badge if user is admin */}
                {isAdmin && (
                    <View style={styles.adminBadge}>
                        <Text style={styles.adminText}>Admin</Text>
                    </View>
                )}

                {isClickable && (
                    <Ionicons name="ellipsis-vertical" size={20} color="#ccc" />
                )}
            </TouchableOpacity>
        );
    };

    if (loading) return <ActivityIndicator style={{ marginTop: 20 }} />;

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: "Group Members" }} />

            <Text style={styles.title}>Group Members ({members.length})</Text>
            {group?.admin_id === currentUserId && (
                <Text style={styles.subtitle}>Tap on a member to manage permissions</Text>
            )}

            <FlatList
                data={members}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                contentContainerStyle={{ paddingBottom: 20 }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: "#f9f9f9" },
    title: { fontSize: 22, fontWeight: "bold", marginBottom: 5, color: "#333" },
    subtitle: { fontSize: 14, color: "#666", marginBottom: 15 },

    memberRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "white",
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    avatar: {
        width: 45,
        height: 45,
        borderRadius: 25,
        backgroundColor: "#e3f2fd",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 15,
        borderWidth: 1,
        borderColor: "#bbdefb"
    },
    avatarText: { fontSize: 18, fontWeight: "bold", color: "#1976D2" },
    memberName: { fontSize: 16, fontWeight: "600", color: "#333" },
    memberEmail: { fontSize: 12, color: "#888" },

    adminBadge: {
        backgroundColor: "#FFF8E1",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#FFECB3",
        marginRight: 5
    },
    adminText: { fontSize: 10, fontWeight: "bold", color: "#FFA000" }
});