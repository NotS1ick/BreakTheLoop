import React from "react";
import { View, ToastAndroid, ScrollView } from "react-native";
import TimePicker from "@/components/TimePicker";
import { Button, ButtonText } from "@/components/ui/button";
import { FirebaseAuthService } from "@/services/FirebaseAuthService";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppBlockerStore } from "@/store/useAppBlockerStore";
import { Text } from "@/components/ui/text";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import { Box } from "@/components/ui/box";
import {
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
} from "@/components/ui/slider";
import { Pressable } from "@/components/ui/pressable";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import {
  useToast,
  Toast,
  ToastTitle,
  ToastDescription,
} from "@/components/ui/toast";

export default function Settings() {
  const toast = useToast();
  const { screenTimeGoalHours, setScreenTimeGoal } = useAppBlockerStore();
  const { blockingBufferMs, setBlockingBuffer } = useAppBlockerStore();
  const [localGoal, setLocalGoal] = React.useState(screenTimeGoalHours);

  React.useEffect(() => {
    setLocalGoal(screenTimeGoalHours);
  }, [screenTimeGoalHours]);

  const showNewToast = () => {
    const newId = `toast-${Date.now()}`;

    toast.show({
      id: newId,
      placement: "top",
      duration: 3000,
      render: ({ id }) => (
        <Toast action="success" variant="solid">
          <ToastTitle className="font-ndot">Logged out!</ToastTitle>
          <ToastDescription className="font-ndot">
            Logout was successful.
          </ToastDescription>
        </Toast>
      ),
    });
  };

  const handleToast = () => {
    showNewToast();
  };

  const handleLogout = async () => {
    try {
      const result = await FirebaseAuthService.signOut();
      if (result.success) {
        useAuthStore.getState().clearUserData();
        handleToast();
      } else {
        ToastAndroid.show("Logout failed", ToastAndroid.SHORT);
      }
    } catch (e) {
      console.error(e);
      ToastAndroid.show("Logout error", ToastAndroid.SHORT);
    }
  };

  const handleGoalChange = (value: number) => {
    setLocalGoal(value);
  };

  const handleGoalChangeEnd = (value: number) => {
    setScreenTimeGoal(value);
  };

  const incrementGoal = () => {
    const newValue = Math.min(localGoal + 1, 12);
    setLocalGoal(newValue);
    setScreenTimeGoal(newValue);
  };

  const decrementGoal = () => {
    const newValue = Math.max(localGoal - 1, 1);
    setLocalGoal(newValue);
    setScreenTimeGoal(newValue);
  };

  return (
    <View className="flex-1 bg-[#0a0a0a]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 120,
          paddingTop: 64,
          paddingHorizontal: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="bg-white/5 rounded-3xl p-5 border border-white/10 mb-5">
          <Text className="text-white/60 text-sm mb-4 font-ndot">
            Daily Screen Time Goal
          </Text>

          <HStack className="justify-center items-center gap-6 mb-6">
            <Pressable
              onPress={decrementGoal}
              className="w-12 h-12 rounded-full bg-white/10 items-center justify-center active:bg-white/20"
            >
              <FontAwesome name="minus" size={16} color="#fff" />
            </Pressable>

            <VStack className="items-center">
              <Text className="text-white text-5xl font-ndot">{localGoal}</Text>
              <Text className="text-white/50 text-sm font-ndot">hours</Text>
            </VStack>

            <Pressable
              onPress={incrementGoal}
              className="w-12 h-12 rounded-full bg-white/10 items-center justify-center active:bg-white/20"
            >
              <FontAwesome name="plus" size={16} color="#fff" />
            </Pressable>
          </HStack>

          <View className="px-2">
            <Slider
              value={localGoal}
              minValue={1}
              maxValue={12}
              step={1}
              onChange={handleGoalChange}
              onChangeEnd={handleGoalChangeEnd}
              size="md"
            >
              <SliderTrack className="bg-white/10 h-2 rounded-full">
                <SliderFilledTrack
                  className="bg-gradient-to-r from-pink-500 to-purple-500 rounded-full"
                  style={{ backgroundColor: "#8B5CF6" }}
                />
              </SliderTrack>
              <SliderThumb className="bg-white w-6 h-6 rounded-full shadow-lg" />
            </Slider>
            <HStack className="justify-between mt-2">
              <Text className="text-white/40 text-xs font-ndot">1h</Text>
              <Text className="text-white/40 text-xs font-ndot">12h</Text>
            </HStack>
          </View>
        </View>

        <View className="bg-white/5 rounded-3xl p-5 border border-white/10 mb-5 ">
          <Text className="text-white/60 text-sm mb-4 font-ndot">
            Pre-Event Blocking Buffer
          </Text>
          <Box className="flex items-center justify-center w-full ">
            <TimePicker
              value={blockingBufferMs}
              onValueChange={(ms) => setBlockingBuffer(ms)}
              label="Time before the event, to activate the limit"
            />
          </Box>
        </View>
      </ScrollView>

      <View className="absolute bottom-12 left-0 right-0 items-center">
        <Button
          onPress={handleLogout}
          variant="solid"
          className="text-white bg-red-600 rounded-2xl items-center px-8 py-3 h-12"
        >
          <ButtonText className="font-ndot text-base">Logout</ButtonText>
        </Button>
      </View>
    </View>
  );
}
