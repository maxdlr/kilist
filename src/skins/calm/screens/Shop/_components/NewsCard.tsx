import Press from "@/components/elements/Press";
import { NavArrowRightIcon, SparksIcon, XmarkIcon } from "@/components/icons";
import useNews from "@/hooks/useNews";
import common from "@/i18n/common";
import { useSkin, useSkinStyles } from "@/providers/SkinProvider";
import { CText } from "@/skins/calm/components";
import { calmColors, useCalmColors } from "@/skins/calm/theme/useCalmColors";
import type { Skin } from "@/skins/types";
import withPressed from "@/utils/withPressed";
import { StyleSheet, View } from "react-native";
import { NewsSlide } from "./NewsSlide";

const NewsCard = () => {
  const skin = useSkin();
  const C = useCalmColors();
  const styles = useSkinStyles(createStyles);
  const { news, open, dismiss } = useNews();

  return (
    <NewsSlide news={news} gap={0}>
      {(item) => (
        <View style={styles.card}>
          <Press
            accessibilityRole={item.url ? "button" : undefined}
            accessibilityLabel={`${common.news.label}. ${item.title}. ${item.body}`}
            disabled={!item.url}
            onPress={open}
            style={withPressed(styles.main)}
          >
            <SparksIcon size={skin.size.icon.action + 2} color={C.newsCard.icon} strokeWidth={1.8} />
            <View style={styles.text}>
              <CText weight="medium" size={skin.type.body} color={C.newsCard.title}>
                {item.title}
              </CText>
              <CText size={skin.type.label} color={C.newsCard.body}>
                {item.body}
              </CText>
            </View>
            {item.url && <NavArrowRightIcon size={18} color={C.newsCard.close} strokeWidth={2} />}
          </Press>
          <Press
            accessibilityRole="button"
            accessibilityLabel={common.news.dismiss}
            hitSlop={skin.spacing.small}
            onPress={dismiss}
            style={withPressed(styles.close)}
          >
            <XmarkIcon size={skin.size.icon.action - 4} color={C.newsCard.close} strokeWidth={1.8} />
          </Press>
        </View>
      )}
    </NewsSlide>
  );
};

const createStyles = (s: Skin, C = calmColors(s)) =>
  StyleSheet.create({
    card: {
      backgroundColor: C.newsCard.fill,
      borderColor: C.newsCard.border,
      borderRadius: s.shape.radius + 2,
      borderWidth: s.shape.border,
      marginBottom: s.spacing.stack,
      marginHorizontal: s.spacing.gutter,
    },
    main: {
      alignItems: "center",
      flexDirection: "row",
      gap: s.spacing.inline,
      padding: s.spacing.stack,
      paddingRight: s.spacing.stack + s.size.button.xs,
    },
    text: { flex: 1, gap: s.spacing.hair, minWidth: 0 },
    close: {
      alignItems: "center",
      height: s.size.button.xs,
      justifyContent: "center",
      position: "absolute",
      right: s.spacing.tight,
      top: s.spacing.tight,
      width: s.size.button.xs,
    },
  });

export default NewsCard;
