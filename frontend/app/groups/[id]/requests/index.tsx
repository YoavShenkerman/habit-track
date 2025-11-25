import React, { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, Alert } from "react-native";
import {Stack, useLocalSearchParams, useRouter} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import api from "@/app/services/api";

interface JoinRequest {
    id: number;
    user_id: number;
    user_name: string;
}

export default function GroupRequestsPage() {
    const router = useRouter();
    const { id } = useLocalSearchParams();
    const [requests, setRequests] = useState<JoinRequest[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchRequests();
    }, [id]);

    const fetchRequests = async () => {
        try {
            const res = await api.get<JoinRequest[]>(`/groups/${id}/join_requests`);
            setRequests(res.data);
        } catch (error) {
            Alert.alert("Error", "Failed to load join requests");
            router.back();
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (requestId: number, userName: string) => {
        try {
            await api.post(`/groups/${id}/join_requests/${requestId}/approve`);
            setRequests(prev => prev.filter(r => r.id !== requestId));
            Alert.alert("Success", `${userName} added to the group!`);
        } catch (error) {
            Alert.alert("Error", "Failed to approve request");
        }
    };

    const handleReject = async (requestId: number, userName: string) => {
        try {
            await api.post(`/groups/${id}/join_requests/${requestId}/reject`);
            setRequests(prev => prev.filter(r => r.id !== requestId));
            Alert.alert("Rejected", `Request from ${userName} rejected.`);
        } catch (error) {
            Alert.alert("Error", "Failed to reject request");
        }
    };

    const renderItem = ({ item }: { item: JoinRequest }) => (
        <View style={styles.card}>
            <View style={styles.userInfo}>
                <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.user_name.charAt(0).toUpperCase()}</Text>
                </View>
                <Text style={styles.name}>{item.user_name}</Text>
            </View>

            <View style={styles.actions}>
                <TouchableOpacity onPress={() => handleReject(item.id, item.user_name)} style={styles.rejectBtn}>
                    <Ionicons name="close" size={24} color="#E53935" />
                </TouchableOpacity>

                <TouchableOpacity onPress={() => handleApprove(item.id, item.user_name)} style={styles.approveBtn}>
                    <Ionicons name="checkmark" size={24} color="white" />
                </TouchableOpacity>
            </View>
        </View>
    );

    if (loading) return <ActivityIndicator size="large" color="#2e78b7" style={{ marginTop: 20 }} />;

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ title: "Group Join Requests" }} />

            <Text style={styles.title}>Pending Requests ({requests.length})</Text>
            <FlatList
                data={requests}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderItem}
                ListEmptyComponent={<Text style={styles.empty}>No pending requests at the moment.</Text>}
                contentContainerStyle={{ paddingBottom: 20 }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: "#f5f5f5" },
    title: { fontSize: 22, fontWeight: "bold", marginBottom: 15, color: "#333" },

    card: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: 'white',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
    },
    userInfo: { flexDirection: 'row', alignItems: 'center' },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#e3f2fd",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12
    },
    avatarText: { fontSize: 16, fontWeight: "bold", color: "#1976D2" },
    name: { fontSize: 16, fontWeight: "600", color: "#333" },

    actions: { flexDirection: 'row', gap: 10 },
    rejectBtn: {
        padding: 8,
        borderRadius: 20,
        backgroundColor: '#FFEBEE',
        justifyContent: 'center',
        alignItems: 'center'
    },
    approveBtn: {
        padding: 8,
        borderRadius: 20,
        backgroundColor: '#4CAF50',
        justifyContent: 'center',
        alignItems: 'center',
        width: 40,
        height: 40
    },
    empty: { textAlign: 'center', marginTop: 40, color: '#888', fontSize: 16 }
});