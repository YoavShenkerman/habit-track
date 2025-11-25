import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Button,
    Alert,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    ScrollView
} from "react-native";
import {Stack, useRouter} from "expo-router";
import api from "@/app/services/api";

export default function JoinGroup() {
    const router = useRouter();
    const [code, setCode] = useState("");
    const [loading, setLoading] = useState(false);

    const handleJoin = async () => {
        if (!code.trim()) {
            Alert.alert("Error", "Please enter a join code");
            return;
        }

        setLoading(true);

        try {
            await api.post("/groups/join", { code: code.trim() });

            Alert.alert(
                "Request Sent",
                "Your join request has been sent to the group admin. You will see the group once approved.",
                [{ text: "OK", onPress: () => router.replace("/groups") }]
            );

        } catch (error: any) {
            let message = "Failed to join group";
            if (error.response && error.response.data) {
                message = error.response.data.detail || JSON.stringify(error.response.data);
            }
            Alert.alert("Error", message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: "#fff" }}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
            <Stack.Screen options={{ title: "Join Groups" }} />

            <ScrollView contentContainerStyle={styles.container}>
                <Text style={styles.title}>Join a Group</Text>
                <Text style={styles.subTitle}>Enter the unique code shared by your friend.</Text>

                <View style={styles.card}>
                    <Text style={styles.label}>Group Code</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. abcd1234"
                        value={code}
                        onChangeText={setCode}
                        autoCapitalize="none"
                        autoCorrect={false}
                    />

                    <View style={styles.buttonContainer}>
                        <Button
                            title={loading ? "Sending Request..." : "Join Group"}
                            onPress={handleJoin}
                            disabled={loading}
                        />
                    </View>
                </View>

                <Button title="Cancel" color="gray" onPress={() => router.back()} />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, padding: 20, justifyContent: 'center' },
    title: { fontSize: 28, fontWeight: "bold", textAlign: "center", color: "#333", marginBottom: 10 },
    subTitle: { fontSize: 16, textAlign: "center", marginBottom: 30, color: "#666" },

    card: {
        backgroundColor: '#f9f9f9',
        padding: 20,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#eee',
        marginBottom: 20
    },

    label: { fontWeight: "600", marginBottom: 8, color: "#555" },
    input: {
        borderWidth: 1,
        borderColor: "#ccc",
        borderRadius: 8,
        padding: 12,
        marginBottom: 20,
        fontSize: 18,
        backgroundColor: "#fff",
        textAlign: 'center',
        letterSpacing: 2
    },
    buttonContainer: { marginTop: 10 }
});