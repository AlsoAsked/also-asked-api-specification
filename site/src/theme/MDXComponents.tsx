// Adds the components that src/remark/language-tabs.ts puts into the pages.
import Heading from '@theme/Heading';
import TabItem from '@theme/TabItem';
import Tabs from '@theme/Tabs';
import MDXComponents from '@theme-original/MDXComponents';

export default { ...MDXComponents, Heading, TabItem, Tabs };
