import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Input,
  Select,
  Button,
  message,
  DatePicker,
  Row,
  Col,
  Tag,
  Card,
  Alert,
  Modal,
  List,
  Popover,
} from 'antd';
import {
  ReloadOutlined,
  CheckCircleOutlined,
  ExpandOutlined,
  EyeOutlined,
  CloudOutlined,
} from '@ant-design/icons';
import axios from './axios-config';
import dayjs from 'dayjs';
import MenuLink from './MenuLink';
import ViewImage from './ViewImage';
import PopupDateOffsetPicker from './PopupDateOffsetPicker';

const FormLabel = ({ label }) => (
  <div style={{ marginBottom: 6, fontWeight: 600, fontSize: 13, color: '#374151' }}>
    {label} <span style={{ color: '#ef4444' }}>*</span>
  </div>
);

// Format helper to capitalize branch name (e.g. 'events' -> 'Events')
const capitalize = (str) => (str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : '');

// Chuẩn hóa chuỗi để so khớp Game sang App
const normalizeName = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export default function CreateNew() {
  // Chọn Game & Date bộ lọc toàn cục
  const [selectedGame, setSelectedGame] = useState();
  const [selectedDate, setSelectedDate] = useState(dayjs());
  const [gameList, setGameList] = useState([]);

  // Form Fields
  const [title, setTitle] = useState('');
  const [publishDate, setPublishDate] = useState(dayjs());
  const [fromDate, setFromDate] = useState();
  const [toDate, setToDate] = useState();
  const [toPopoverOpen, setToPopoverOpen] = useState(false);
  const [app, setApp] = useState();
  const [category, setCategory] = useState();
  const [mechanic, setMechanic] = useState();
  const [dynamics, setDynamics] = useState();
  const [rewardTypes, setRewardTypes] = useState();

  // Search queries for dropdowns to allow custom additions
  const [catSearch, setCatSearch] = useState('');
  const [mechSearch, setMechSearch] = useState('');
  const [dynSearch, setDynSearch] = useState('');
  const [rewSearch, setRewSearch] = useState('');

  // Options state (lấy từ API /release-options)
  const [rawOptions, setRawOptions] = useState({});
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [categoryList, setCategoryList] = useState([]);
  const [mechanicList, setMechanicList] = useState([]);
  const [dynamicsList, setDynamicsList] = useState([]);
  const [rewardTypesList, setRewardTypesList] = useState([]);

  const [loading, setLoading] = useState(false);
  const [gridLoading, setGridLoading] = useState(false);
  const [urlEdit, setURLEdit] = useState(undefined);
  const [submittedLog, setSubmittedLog] = useState(null);

  // Modal xem ảnh gallery
  const [viewImageModal, setViewImageModal] = useState({ open: false, galleryId: null, url: null, post_slug: null, reskinName: null });

  // Grid danh sách các release
  const [createdList, setCreatedList] = useState([]);

  // Format apps from options.apps
  const appOptions = useMemo(() => {
    const apps = rawOptions?.apps || [];
    return apps.map((item) => ({
      value: item.id,
      label: item.name,
      name: item.name,
    }));
  }, [rawOptions]);

  // Initialize option lists from rawOptions (data.json)
  useEffect(() => {
    if (rawOptions) {
      // 1. Categories (branches: Events, Features, Content, Seasons)
      if (Array.isArray(rawOptions.mechanicCategories)) {
        const uniqueBranches = Array.from(
          new Set(rawOptions.mechanicCategories.map((m) => capitalize(m.branch)))
        ).filter(Boolean);
        setCategoryList(uniqueBranches);

        // Lưu toàn bộ danh sách object { id, name, branch } để lấy ID
        setMechanicList(rawOptions.mechanicCategories);
      }

      // 2. Dynamics: Lưu toàn bộ danh sách object { id, name }
      if (rawOptions.tagOptions?.Dynamics) {
        setDynamicsList(rawOptions.tagOptions.Dynamics);
      }

      // 3. Reward Types: Lưu toàn bộ danh sách object { id, name }
      if (rawOptions.tagOptions?.['Reward Types']) {
        setRewardTypesList(rawOptions.tagOptions['Reward Types']);
      }
    }
  }, [rawOptions]);

  // When category changes, filter mechanics relevant to that category/branch
  const availableMechanics = useMemo(() => {
    if (!category || !Array.isArray(rawOptions.mechanicCategories)) {
      return mechanicList;
    }
    const filtered = rawOptions.mechanicCategories.filter(
      (m) => capitalize(m.branch) === category || m.branch?.toLowerCase() === category?.toLowerCase()
    );
    return filtered.length > 0 ? filtered : mechanicList;
  }, [category, rawOptions, mechanicList]);

  // Hàm tìm kiếm App tương ứng từ Game được chọn
  const matchAppFromGame = useCallback(
    (gameObj) => {
      if (!gameObj || !appOptions.length) return null;
      const targetApp = normalizeName(gameObj.app_name);
      const targetName = normalizeName((gameObj.name || '').replace(/^\d+[\.\s\-]+/, ''));

      // 1. So khớp chính xác
      let found = appOptions.find(
        (a) => normalizeName(a.name) === targetApp || normalizeName(a.name) === targetName
      );
      if (found) return found;

      // 2. So khớp chứa chuỗi (contains)
      found = appOptions.find((a) => {
        const aNorm = normalizeName(a.name);
        return aNorm.includes(targetApp) || targetApp.includes(aNorm) || aNorm.includes(targetName);
      });
      return found || null;
    },
    [appOptions]
  );

  // Tải danh sách Release/Event cho Game + Date vào grid từ API /createNewItem
  const loadGameEvents = useCallback(
    async (gameId, date, showToast = false) => {
      if (!gameId) {
        if (showToast) message.warning('Vui lòng chọn game trước!');
        return;
      }

      setGridLoading(true);
      try {
        const dateStr = date ? date.format('YYYY-MM-DD') : '';
        const itemRes = await axios.get(`/createNewItem?gameid=${gameId}${dateStr ? `&date=${dateStr}` : ''}`);
        const items = Array.isArray(itemRes.data?.data) ? itemRes.data.data : [];
        setCreatedList(items);

        if (showToast) {
          if (items.length > 0) {
            message.success(`Đã tải ${items.length} release từ Database!`);
          } else {
            message.info('Không có release nào cho game này.');
          }
        }
      } catch (err) {
        console.error('Lỗi khi tải danh sách release:', err);
        if (showToast) message.error('Lỗi tải danh sách!');
      } finally {
        setGridLoading(false);
      }
    },
    []
  );

  // Khi người dùng chọn Game ở thanh điều khiển
  const handleGameSelect = (gameId) => {
    setSelectedGame(gameId);
    const gameObj = gameList.find((g) => g.value === gameId);

    // Tự động tìm và gán đúng App trong form
    if (gameObj) {
      const matchedApp = matchAppFromGame(gameObj);
      if (matchedApp) {
        setApp(matchedApp.value);
      }
    }

    // Tự động tải danh sách release tương ứng vào grid
    loadGameEvents(gameId, selectedDate);
  };

  // Khi người dùng đổi Date
  const handleDateSelect = (date) => {
    setSelectedDate(date);
    if (selectedGame) {
      loadGameEvents(selectedGame, date);
    }
  };

  // Nút "Load lại danh sách" ở header của grid
  const handleReloadList = () => {
    if (selectedGame) {
      loadGameEvents(selectedGame, selectedDate, true);
    } else {
      message.info('Vui lòng chọn game trước!');
    }
  };

  // Load ban đầu: danh sách options và game từ /release-options
  const fetchInitialData = async () => {
    setOptionsLoading(true);
    try {
      const optionsRes = await axios.get('/release-options');
      const data = optionsRes.data;

      if (data) {
        if (data.options) {
          setRawOptions(data.options);
        } else if (data.apps) {
          setRawOptions(data);
        }

        const games = data.listGames || data.listGame;
        if (Array.isArray(games) && games.length > 0) {
          setGameList(
            games.map((item) => ({
              value: item.id,
              label: item.name,
              name: item.name,
              app_name: item.app_name,
            }))
          );
        }
      }
    } catch (err) {
      console.error('Lỗi khi tải /release-options:', err);
    } finally {
      setOptionsLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  // Helper function to build select options preserving ID as value and Name as label
  const buildSelectOptions = (list, searchVal) => {
    const trimmed = (searchVal || '').trim();
    const options = (list || []).map((item) => {
      if (typeof item === 'object' && item !== null) {
        return {
          value: item.id || item.value || item.name,
          label: item.name || item.label || item.id,
          name: item.name || item.label,
        };
      }
      return { value: item, label: item, name: item };
    });

    const exists = options.some(
      (opt) => (opt.label || '').toLowerCase() === trimmed.toLowerCase()
    );
    if (trimmed && !exists) {
      return [{ value: trimmed, label: `+ Add "${trimmed}"`, name: trimmed }, ...options];
    }
    return options;
  };

  const catOptions = useMemo(() => buildSelectOptions(categoryList, catSearch), [categoryList, catSearch]);
  const mechOptions = useMemo(() => buildSelectOptions(availableMechanics, mechSearch), [availableMechanics, mechSearch]);
  const dynOptions = useMemo(() => buildSelectOptions(dynamicsList, dynSearch), [dynamicsList, dynSearch]);
  const rewOptions = useMemo(() => buildSelectOptions(rewardTypesList, rewSearch), [rewardTypesList, rewSearch]);

  const handleSelectWithCustom = (val, currentList, setList, setValue) => {
    setValue(val);
    if (val && !currentList.some((item) => (typeof item === 'object' ? item.id === val : item === val))) {
      setList((prev) => [{ id: val, name: val }, ...prev]);
    }
  };


  const isFromRequired = ['events', 'event', 'seasons', 'season'].includes(
    (category || '').trim().toLowerCase()
  );

  // Hàm xử lý Reset trắng các ô nhập khi tạo mới thành công
  const resetFormInputs = () => {
    setTitle('');
    setCategory(undefined);
    setMechanic(undefined);
    setDynamics(undefined);
    setRewardTypes(undefined);
    setFromDate(undefined);
    setToDate(undefined);
    setURLEdit(undefined);
  };

  // Xử lý nút Create New: Gọi API /createNewItem (với fallback tự động)
  const handleCreate = async () => {
    // 1. Kiểm tra bắt buộc chọn Game
    if (!selectedGame) {
      message.warning('Vui lòng chọn Game bắt buộc trước khi tạo!');
      return;
    }

    const releaseTitle = title?.trim();
    if (!releaseTitle) {
      message.warning('Vui lòng nhập Title!');
      return;
    }

    if (isFromRequired && !fromDate) {
      message.warning('Vui lòng chọn ngày From khi Category là Events hoặc Seasons!');
      return;
    }

    // Tìm tên tương ứng của các ID để hiển thị log rõ ràng
    const selectedAppObj = appOptions.find((a) => a.value === app);
    const appName = selectedAppObj ? selectedAppObj.name : (app || 'Chưa chọn');

    const fromStr = fromDate ? fromDate.format('YYYY/MM/DD') : '';
    const toStr = toDate ? toDate.format('YYYY/MM/DD') : '';
    const dateStr = selectedDate ? selectedDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
    const publicDateStr = publishDate ? publishDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
    

    setLoading(true);

    try {
      // GỌI API BACKEND: POST /createNewItem (chỉ truyền ID)
      const response = await axios.post('/createNewItem', {
        gameid: selectedGame,
        gameId: selectedGame,
        name: releaseTitle,
        title: releaseTitle,
        date: dateStr,
        publicDate: publicDateStr,
        from: fromStr,
        to: toStr,
        app: app,
        appName,
        category,
        mechanic,
        mechanic_id: mechanic,
        dynamics,
        dynamics_id: dynamics,
        rewardTypes,
        reward_types: rewardTypes,
        status: 1,
      });

      if (response.data && (response.data.data || response.data.result)) {
        const item = response.data.data || response.data.result;
        setCreatedList((prev) => [item, ...prev]);
        resetFormInputs();
        message.success(`Đã tạo và lưu CSDL: "${releaseTitle}"`);
      } else {
        resetFormInputs();
        loadGameEvents(selectedGame, selectedDate);
        message.success(`Đã tạo và lưu CSDL: "${releaseTitle}"`);
      }
    } catch (apiErr) {
      console.error('Lỗi khi tạo release:', apiErr);
      message.error(`Lỗi khi tạo: ${apiErr.response?.data?.error || apiErr.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Cập nhật trạng thái status: 1 -> 2 (Public) hoặc 3 (Đẩy Google Sheet)
  const handleUpdateStatus = async (item) => {
    setLoading(true);
    try {
      
      if (item.id && typeof item.id === 'number') {
        await axios.put(`/createNewItem/${item.id}`, item);
      }
      setCreatedList((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: 3 } : i))
      );
      message.success('Đã cập nhật và đẩy lên Google Sheet thành công!');
      setLoading(false);
    } catch (err) {
      message.error('Lỗi cập nhật trạng thái');
      setLoading(false);
    }
    
  };

  return (
    <div style={{ padding: 16, maxWidth: 1200, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      <MenuLink activeKey="create-gallery" />

      {/* THANH ĐIỀU KHIỂN: Chọn Game + Date (Tự động điền App và tải danh sách) */}
      <Card
        style={{
          marginTop: 16,
          borderRadius: 8,
          border: '1px solid #e5e7eb',
          backgroundColor: '#f8fafc',
          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.04)',
        }}
        bodyStyle={{ padding: '16px 20px' }}
      >
        <Row gutter={[16, 12]} align="bottom">
          <Col xs={24} md={12}>
            <div style={{ marginBottom: 6, fontWeight: 600, fontSize: 13, color: '#1e293b' }}>
              🎮 Chọn Game <span style={{ color: '#ef4444' }}>*</span> (Tự động gán App & tải danh sách bên dưới)
            </div>
            <Select
              showSearch
              allowClear
              placeholder="Chọn game (bắt buộc)..."
              style={{ width: '100%' }}
              status={!selectedGame ? 'warning' : ''}
              loading={optionsLoading}
              value={selectedGame}
              options={gameList}
              onChange={handleGameSelect}
              filterOption={(input, option) =>
                (option?.label || '').toLowerCase().includes(input.toLowerCase())
              }
            />
          </Col>

          <Col xs={24} md={8}>
            <div style={{ marginBottom: 6, fontWeight: 600, fontSize: 13, color: '#1e293b' }}>
              📅 Chọn Date
            </div>
            <DatePicker
              style={{ width: '100%' }}
              value={selectedDate}
              onChange={handleDateSelect}
              format="YYYY/MM/DD"
            />
          </Col>

          <Col xs={24} md={4}>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={() => loadGameEvents(selectedGame, selectedDate, true)}
              loading={gridLoading}
              block
              style={{ fontWeight: 600 }}
            >
              Tải danh sách
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Form Tạo Mới */}
      <Card
        style={{
          marginTop: 16,
          borderRadius: 8,
          boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)',
          border: '1px solid #e5e7eb',
        }}
        bodyStyle={{ padding: 24 }}
      >
        <Row gutter={[16, 20]}>
          {/* 1. Title * */}
          <Col xs={24} md={12}>
            <FormLabel label="Title" />
            <Input
              placeholder="Release name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              allowClear
            />
          </Col>

          {/* 2. Publish Date * */}
          <Col xs={24} sm={8} md={4}>
            <FormLabel label="Publish Date" />
            <DatePicker
              style={{ width: '100%' }}
              value={publishDate}
              onChange={(date) => {
                setPublishDate(date);
              }}
              format="MMM D, YYYY"
            />
          </Col>

          {/* 3. From */}
          <Col xs={12} sm={8} md={4}>
            <div style={{ marginBottom: 6, fontWeight: 600, fontSize: 13, color: '#374151' }}>
              From {isFromRequired && <span style={{ color: '#ef4444' }}>*</span>}
            </div>
            <DatePicker
              style={{ width: '100%' }}
              value={fromDate}
              status={isFromRequired && !fromDate ? 'warning' : ''}
              onChange={(date) => setFromDate(date)}
              format="YYYY/MM/DD"
              placeholder="Từ ngày"
            />
          </Col>

          {/* 4. To */}
          <Col xs={12} sm={8} md={4}>
            <div style={{ marginBottom: 6, fontWeight: 600, fontSize: 13, color: '#374151' }}>
              To
            </div>
            <Popover
              open={toPopoverOpen}
              trigger="click"
              onOpenChange={(visible) => setToPopoverOpen(visible)}
              content={
                <PopupDateOffsetPicker
                  selectedDate={toDate}
                  allowPast
                  onChange={(date) => setToDate(date)}
                  onClose={() => setToPopoverOpen(false)}
                />
              }
            >
              <Input
                style={{ width: '100%' }}
                readOnly
                allowClear
                placeholder="Đến ngày"
                value={toDate ? toDate.format('YYYY/MM/DD') : ''}
                onChange={(e) => {
                  if (!e.target.value) setToDate(undefined);
                }}
                onClick={() => setToPopoverOpen(true)}
              />
            </Popover>
          </Col>

          {/* 5. App * (Tự động điền khi chọn Game ở trên) */}
          <Col xs={24} md={8}>
            <FormLabel label="App" />
            <Select
              showSearch
              allowClear
              placeholder="Choose an app..."
              style={{ width: '100%' }}
              loading={optionsLoading}
              value={app}
              options={appOptions}
              onChange={(val) => setApp(val)}
              filterOption={(input, option) =>
                (option?.label?.toLowerCase() || '').includes(input.toLowerCase())
              }
            />
          </Col>

          {/* 6. Category * */}
          <Col xs={24} md={8}>
            <FormLabel label="Category" />
            <Select
              showSearch
              allowClear
              placeholder="Choose a category..."
              style={{ width: '100%' }}
              loading={optionsLoading}
              value={category}
              options={catOptions}
              onSearch={setCatSearch}
              onChange={(val) => {
                handleSelectWithCustom(val, categoryList, setCategoryList, setCategory);
                setMechanic(undefined);
              }}
              filterOption={(input, option) =>
                (option?.label?.toLowerCase() || '').includes(input.toLowerCase())
              }
            />
          </Col>

          {/* 7. Mechanic * */}
          <Col xs={24} md={8}>
            <FormLabel label="Mechanic" />
            <Select
              showSearch
              allowClear
              placeholder="Choose a mechanic..."
              style={{ width: '100%' }}
              loading={optionsLoading}
              value={mechanic}
              options={mechOptions}
              onSearch={setMechSearch}
              onChange={(val) => handleSelectWithCustom(val, mechanicList, setMechanicList, setMechanic)}
              filterOption={(input, option) =>
                (option?.label?.toLowerCase() || '').includes(input.toLowerCase())
              }
            />
          </Col>
        </Row>

        {/* Section Tags */}
        <div
          style={{
            marginTop: 28,
            marginBottom: 20,
            paddingTop: 20,
            borderTop: '1px solid #e5e7eb',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700, color: '#111827' }}>Tags</div>
        </div>

        <Row gutter={[16, 20]}>
          {/* 8. Dynamics * */}
          <Col xs={24} md={8}>
            <FormLabel label="Dynamics" />
            <Select
              showSearch
              allowClear
              placeholder="Choose..."
              style={{ width: '100%' }}
              loading={optionsLoading}
              value={dynamics}
              options={dynOptions}
              onSearch={setDynSearch}
              onChange={(val) => handleSelectWithCustom(val, dynamicsList, setDynamicsList, setDynamics)}
              filterOption={(input, option) =>
                (option?.label?.toLowerCase() || '').includes(input.toLowerCase())
              }
            />
          </Col>

          {/* 9. Reward Types * */}
          <Col xs={24} md={8}>
            <FormLabel label="Reward Types" />
            <Select
              showSearch
              allowClear
              placeholder="Choose..."
              style={{ width: '100%' }}
              loading={optionsLoading}
              value={rewardTypes}
              options={rewOptions}
              onSearch={setRewSearch}
              onChange={(val) => handleSelectWithCustom(val, rewardTypesList, setRewardTypesList, setRewardTypes)}
              filterOption={(input, option) =>
                (option?.label?.toLowerCase() || '').includes(input.toLowerCase())
              }
            />
          </Col>
        </Row>

        {/* Action Button & API Indicator */}
        <div style={{ marginTop: 32, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            type="primary"
            size="large"
            onClick={handleCreate}
            loading={loading}
            style={{ minWidth: 160, fontWeight: 600 }}
          >
            Create New
          </Button>
        </div>

       

        {/* Link Edit Result */}
        {urlEdit && (
          <div style={{ marginTop: 20 }}>
            <Alert
              message={
                <a href={urlEdit} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600 }}>
                  👉 Edit Gallery Here
                </a>
              }
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
            />
          </div>
        )}
      </Card>

      {/* Danh Sách Kết Quả Tạo (Style giống trang /check) */}
      <List
        bordered
        style={{ marginTop: 20, backgroundColor: '#ffffff' }}
        header={
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 600, color: '#4b5563' }}>
              Danh sách Release ({createdList.length})
            </span>
            <Button
              type="text"
              size="small"
              icon={<ReloadOutlined />}
              onClick={handleReloadList}
              loading={gridLoading}
              style={{ color: '#2563eb', fontWeight: 500 }}
            >
              Load lại danh sách
            </Button>
          </div>
        }
        locale={{
          emptyText: (
            <span>
              Chưa có release nào trong danh sách. Hãy chọn <b>Game</b> để tải danh sách hoặc nhấn <b>Create New</b>.
            </span>
          ),
        }}
        dataSource={createdList}
        renderItem={(item) => (
          <List.Item
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              padding: '12px 16px',
              gap: '12px 20px',
            }}
          >
            {/* BÊN TAY TRÁI: Tên Event + Tag trạng thái */}
            <div
              style={{
                flex: '1 1 220px',
                minWidth: 0,
                paddingTop: '4px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                wordBreak: 'break-word',
              }}
            >
              <span>{item.name || item.title}</span>
              {item.status === 3 ? (
                <Tag color="success" style={{ marginInlineEnd: 0 }}>Đã lên Sheet</Tag>
              ) : item.status === 2 ? (
                <Tag color="processing" style={{ marginInlineEnd: 0 }}>Đã Public</Tag>
              ) : (
                <Tag color="default" style={{ marginInlineEnd: 0 }}>Chưa Public</Tag>
              )}
            </div>

            {/* BÊN TAY PHẢI: ID màu đỏ + Cụm Icon giống trang /check */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                minWidth: '150px',
                maxWidth: '100%',
                marginLeft: 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  padding: '4px 0',
                }}
              >
                <span
                  style={{
                    color: 'red',
                    fontSize: '12px',
                    fontWeight: '500',
                    wordBreak: 'break-word',
                    cursor: 'pointer',
                  }}
                  title={item.galleryId || item.gallery_id ? `Click để copy ID: ${item.galleryId || item.gallery_id}` : 'ID'}
                  onClick={() => {
                    const gid = item.galleryId || item.gallery_id;
                    if (gid && gid !== 'ID') {
                      navigator.clipboard?.writeText(gid);
                      message.success('Đã copy ID!');
                    }
                  }}
                >
                  {item.galleryId || item.gallery_id || 'ID'}
                </span>

                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                  <Button
                    type="text"
                    size="small"
                    disabled={!((item.galleryId && item.galleryId !== 'ID') || item.gallery_id)}
                    icon={<ExpandOutlined />}
                    onClick={() => {
                      const postSlug = item.post_slug || item.postSlug;
                      const targetUrl = postSlug 
                        ? `https://ai.liquidandgrit.com/feature-database/${postSlug}` 
                        : (item.url || '');
                      const validGalleryId = (item.galleryId && item.galleryId !== 'ID') ? item.galleryId : (item.gallery_id || null);
                      setViewImageModal({ 
                        open: true, 
                        galleryId: validGalleryId, 
                        url: targetUrl, 
                        post_slug: postSlug,
                        reskinName: item.name || item.title 
                      });
                    }}
                    title="Xem ảnh gallery"
                  />
                  <Button
                    type="text"
                    size="small"
                    disabled={!item.url && !item.post_slug && !item.postSlug}
                    icon={<EyeOutlined />}
                    onClick={() => {
                      const postSlug = item.post_slug || item.postSlug;
                      const targetUrl = postSlug 
                        ? `https://ai.liquidandgrit.com/feature-database/${postSlug}` 
                        : item.url;
                      if (targetUrl) {
                        window.open(targetUrl, '_blank');
                      }
                    }}
                    title={(item.url || item.post_slug || item.postSlug) ? 'Mở gallery CMS' : 'Chưa có link CMS'}
                  />
                  <Button
                    type="text"
                    size="small"
                    disabled={item.status === 3 || item.status === 1}
                    onClick={() => handleUpdateStatus(item)}
                    title={item.status === 3 ? 'Đã lên Sheet' : item.status === 2 ? 'Cập nhật lên Google Sheet' : 'Chưa Public'}
                    icon={
                      <CloudOutlined
                        style={{
                          color: item.status === 3 ? '#1677ff' : item.status === 2 ? '#52c41a' : '#9ca3af',
                          fontSize: '18px',
                        }}
                      />
                    }
                  />
                </div>
              </div>
            </div>
          </List.Item>
        )}
      />

      {/* Modal Xem Ảnh Gallery Chuẩn Mobile */}
      <Modal
        open={viewImageModal.open}
        onCancel={() => setViewImageModal({ open: false, galleryId: null, url: null, post_slug: null, reskinName: null })}
        width="95vw"
        style={{ maxWidth: '95vw', top: 10 }}
        footer={null}
        destroyOnClose
      >
        {viewImageModal.open && (
          <ViewImage 
            gallery_id={viewImageModal.galleryId} 
            url={viewImageModal.url} 
            reskinName={viewImageModal.reskinName}
          />
        )}
      </Modal>
    </div>
  );
}
