import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Modal,
  ModalBackdrop,
  ModalContent,
  ModalBody,
  ModalFooter,
} from "@/components/ui/modal";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import {
  Animated,
  TouchableOpacity,
  View,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";

const ITEM_HEIGHT = 60;
const CONTAINER_HEIGHT = 180;

interface WheelPickerProps {
  items: number[];
  onValueChange: (value: number) => void;
  initialValue?: number;
}

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<number>);

const WheelPicker = ({
  items,
  onValueChange,
  initialValue = 0,
}: WheelPickerProps) => {
  const initialIndex = items.indexOf(initialValue);
  const scrollY = useRef(
    new Animated.Value(initialIndex >= 0 ? initialIndex * ITEM_HEIGHT : 0),
  ).current;

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: ITEM_HEIGHT,
      offset: ITEM_HEIGHT * index,
      index,
    }),
    [],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: number; index: number }) => {
      const inputRange = [
        (index - 1) * ITEM_HEIGHT,
        index * ITEM_HEIGHT,
        (index + 1) * ITEM_HEIGHT,
      ];

      const opacity = scrollY.interpolate({
        inputRange,
        outputRange: [0.3, 1, 0.3],
        extrapolate: "clamp",
      });

      const scale = scrollY.interpolate({
        inputRange,
        outputRange: [0.8, 1.2, 0.8],
        extrapolate: "clamp",
      });

      return (
        <Animated.View
          style={{
            height: ITEM_HEIGHT,
            justifyContent: "center",
            alignItems: "center",
            opacity,
            transform: [{ scale }],
          }}
        >
          <Text
            style={{
              color: "white",
              fontFamily: "Ndot",
              fontSize: 24,
              textAlign: "center",
            }}
          >
            {item.toString().padStart(2, "0")}
          </Text>
        </Animated.View>
      );
    },
    [scrollY],
  );

  const handleScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const index = Math.round(y / ITEM_HEIGHT);
      if (index >= 0 && index < items.length) {
        onValueChange(items[index]);
      }
    },
    [items, onValueChange],
  );

  return (
    <View style={{ height: CONTAINER_HEIGHT, width: 60, overflow: "hidden" }}>
      <AnimatedFlatList
        data={items}
        keyExtractor={(item) => item.toString()}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialScrollIndex={initialIndex >= 0 ? initialIndex : 0}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        contentContainerStyle={{
          paddingVertical: (CONTAINER_HEIGHT - ITEM_HEIGHT) / 2,
        }}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        onMomentumScrollEnd={handleScrollEnd}
        scrollEventThrottle={16}
        maxToRenderPerBatch={10}
        windowSize={5}
        nestedScrollEnabled={true}
      />
    </View>
  );
};

interface TimePickerProps {
  value: number; // Value in milliseconds
  onValueChange: (value: number) => void; // Callback with milliseconds
  label?: string; // Optional label text
  buttonClassName?: string; // Custom button styling
  labelClassName?: string; // Custom label styling
}

export default function TimePicker({
  value,
  onValueChange,
  label = "Time before the event, to activate the limit",
  buttonClassName,
  labelClassName,
}: TimePickerProps) {
  const [showModal, setShowModal] = useState(false);

  const [selectedHour, setSelectedHour] = useState(0);
  const [selectedMinute, setSelectedMinute] = useState(0);
  const [selectedSecond, setSelectedSecond] = useState(0);

  useEffect(() => {
    let totalSeconds = Math.floor(value / 1000);
    const h = Math.floor(totalSeconds / 3600);
    totalSeconds %= 3600;
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;

    setSelectedHour(h);
    setSelectedMinute(m);
    setSelectedSecond(s);
  }, [value]);

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 60 }, (_, i) => i);
  const seconds = Array.from({ length: 60 }, (_, i) => i);

  const formatTime = () => {
    let totalSeconds = Math.floor(value / 1000);
    const h = Math.floor(totalSeconds / 3600);
    totalSeconds %= 3600;
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;

    return `${h}:${m.toString().padStart(2, "0")}:${s
      .toString()
      .padStart(2, "0")}`;
  };

  const handleConfirm = () => {
    const totalMs =
      (selectedHour * 3600 + selectedMinute * 60 + selectedSecond) * 1000;
    onValueChange(totalMs);
    setShowModal(false);
  };

  const handleCancel = () => {
    let totalSeconds = Math.floor(value / 1000);
    const h = Math.floor(totalSeconds / 3600);
    totalSeconds %= 3600;
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;

    setSelectedHour(h);
    setSelectedMinute(m);
    setSelectedSecond(s);
    setShowModal(false);
  };

  return (
    <Box>
      <Box className="flex-row items-center gap-[8px] justify-center">
        <TouchableOpacity
          onPress={() => setShowModal(true)}
          className={
            buttonClassName ||
            "bg-[#2C2C2C] px-[20px] py-[10px] rounded-[12px] min-w-[120px] items-center"
          }
        >
          <Text className="text-white font-[Ndot] text-[24px]">
            {formatTime()}
          </Text>
        </TouchableOpacity>
        {label && (
          <Text
            className={
              labelClassName ||
              "text-white font-[Ndot] text-center text-[14px] w-[180px] leading-[16px]"
            }
          >
            {label}
          </Text>
        )}
      </Box>

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
        }}
        size="md"
      >
        <ModalBackdrop />
        <ModalContent className="bg-[#161616] border-[#F20F0C] border-[1px]">
          <View className="p-4 w-full">
            <Box className="flex flex-row w-full justify-around items-center">
              <WheelPicker
                items={hours}
                onValueChange={setSelectedHour}
                initialValue={selectedHour}
              />
              <Box className="flex justify-center items-center h-[150px]">
                <Text className="text-white uppercase font-[Ndot] text-[20px]">
                  h
                </Text>
              </Box>
              <WheelPicker
                items={minutes}
                onValueChange={setSelectedMinute}
                initialValue={selectedMinute}
              />
              <Box className="flex justify-center items-center h-[150px]">
                <Text className="text-white uppercase font-[Ndot] text-[20px]">
                  m
                </Text>
              </Box>
              <WheelPicker
                items={seconds}
                onValueChange={setSelectedSecond}
                initialValue={selectedSecond}
              />
              <Box className="flex justify-center items-center h-[150px]">
                <Text className="text-white uppercase font-[Ndot] text-[20px]">
                  s
                </Text>
              </Box>
            </Box>
          </View>
          <ModalFooter className="flex justify-between w-full gap-[25]">
            <Button
              variant="solid"
              className="text-white mr-3 bg-[#2C2C2C] px-[15px] py-[5px] w-full max-w-[106px]"
              onPress={handleCancel}
            >
              <ButtonText className="font-[Ndot]">Cancel</ButtonText>
            </Button>
            <Button
              variant="solid"
              className="text-white bg-[#F20F0C] px-[15px] py-[5px] w-full max-w-[106px]"
              onPress={handleConfirm}
            >
              <ButtonText className="font-[Ndot]">Confirm</ButtonText>
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
