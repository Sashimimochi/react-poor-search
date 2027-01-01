import React from 'react';
import { read, utils } from 'xlsx';
import './styles.css';
import { DEFAULT_THRESHOLD, SEARCH_MODE, searchDocuments, tokenizeText } from './search';

const DEFAULT_KEYS = ['検索対象を選ぶ'];

const SEARCH_MODE_OPTIONS = [
    { value: SEARCH_MODE.ALL, label: 'すべて' },
    { value: SEARCH_MODE.EXACT, label: '完全一致' },
    { value: SEARCH_MODE.PREFIX, label: '前方一致' },
    { value: SEARCH_MODE.SUFFIX, label: '後方一致' },
    { value: SEARCH_MODE.SUBSTRING, label: '部分一致' },
    { value: SEARCH_MODE.FUZZY, label: '曖昧検索' },
];

class ReactPoorSearch extends React.Component {
    constructor(props) {
        super(props);

        this.fileInput = React.createRef();
        this.state = {
            hitItems: [],
            fileName: '',
            excelData: [],
            searchKeyword: '',
            searchTarget: '',
            searchMode: SEARCH_MODE.ALL,
            keys: DEFAULT_KEYS,
            tokenizedExcelData: [],
            threshold: this.getInitialThreshold(props),
        };

        this.handleChange = this.handleChange.bind(this);
        this.handleReadFile = this.handleReadFile.bind(this);
        this.handleSearchTargetChange = this.handleSearchTargetChange.bind(this);
        this.handleSearchModeChange = this.handleSearchModeChange.bind(this);
        this.handleTriggerReadFile = this.handleTriggerReadFile.bind(this);
    }

    getInitialThreshold(props) {
        if (typeof props.threshold === 'number') {
            return props.threshold;
        }
        return DEFAULT_THRESHOLD;
    }

    handleChange(event) {
        const searchKeyword = event.target.value;

        this.setState((prevState) => ({
            searchKeyword,
            hitItems: searchDocuments({
                tokenizedExcelData: prevState.tokenizedExcelData,
                excelData: prevState.excelData,
                keyword: searchKeyword,
                searchTarget: prevState.searchTarget,
                threshold: prevState.threshold,
                mode: prevState.searchMode,
            }),
        }));
    }

    handleSearchModeChange(event) {
        const searchMode = event.target.value;

        this.setState((prevState) => {
            const nextState = {
                ...prevState,
                searchMode,
            };

            return {
                searchMode,
                hitItems: searchDocuments({
                    tokenizedExcelData: nextState.tokenizedExcelData,
                    excelData: nextState.excelData,
                    keyword: prevState.searchKeyword,
                    searchTarget: nextState.searchTarget,
                    threshold: nextState.threshold,
                    mode: nextState.searchMode,
                }),
            };
        });
    }

    handleSearchTargetChange(event) {
        const searchTarget = event.target.value;

        this.setState((prevState) => {
            const nextState = {
                ...prevState,
                searchTarget,
            };

            return {
                searchTarget,
                hitItems: searchDocuments({
                    tokenizedExcelData: nextState.tokenizedExcelData,
                    excelData: nextState.excelData,
                    keyword: prevState.searchKeyword,
                    searchTarget: nextState.searchTarget,
                    threshold: nextState.threshold,
                    mode: nextState.searchMode,
                }),
            };
        });
    }

    handleTriggerReadFile() {
        if (this.fileInput.current) {
            this.fileInput.current.click();
        }
    }

    handleReadFile(fileObj) {
        if (!fileObj) {
            return;
        }

        this.setState({ fileName: fileObj.name });
        fileObj.arrayBuffer().then((buffer) => {
            const workbook = read(buffer, { type: 'buffer', bookVBA: true });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const data = utils.sheet_to_json(worksheet);
            const keys = this.extractKeys(data);
            const searchTarget = keys[0] || '';
            const tokenizedExcelData = data.map((doc) => this.tokenizeDocument(doc, keys));

            this.setState((prevState) => {
                const nextState = {
                    ...prevState,
                    excelData: data,
                    keys: keys.length > 0 ? keys : DEFAULT_KEYS,
                    searchTarget,
                    tokenizedExcelData,
                };

                return {
                    excelData: data,
                    keys: keys.length > 0 ? keys : DEFAULT_KEYS,
                    searchTarget,
                    tokenizedExcelData,
                    hitItems: searchDocuments({
                        tokenizedExcelData: nextState.tokenizedExcelData,
                        excelData: nextState.excelData,
                        keyword: prevState.searchKeyword,
                        searchTarget: nextState.searchTarget,
                        threshold: nextState.threshold,
                        mode: nextState.searchMode,
                    }),
                };
            });
        });
    }

    extractKeys(data) {
        if (data.length === 0) {
            return [];
        }
        return Object.keys(data[0]);
    }

    tokenizeDocument(doc, keys) {
        return keys.reduce((tokenizedDoc, key) => {
            tokenizedDoc[key] = tokenizeText(doc[key]);
            return tokenizedDoc;
        }, {});
    }

    selectMenu() {
        return this.state.keys.map((key) => (
            <option value={key} key={key}>{key}</option>
        ));
    }

    selectSearchMode() {
        return SEARCH_MODE_OPTIONS.map((option) => (
            <option value={option.value} key={option.value}>{option.label}</option>
        ));
    }

    renderTableCell(item) {
        return this.state.keys.map((key) => (
            <td className="item" key={key}>
                {item[key]}
            </td>
        ));
    }

    renderTableComponent(items) {
        return items.map((item, index) => (
            <tr key={index}>
                {this.renderTableCell(item)}
            </tr>
        ));
    }

    renderTableCellHeader() {
        return this.state.keys.map((key) => (
            <th className="header" key={key}>
                {key}
            </th>
        ));
    }

    renderTable(items) {
        return (
            <table className="items">
                <thead>
                    <tr>
                        {this.renderTableCellHeader()}
                    </tr>
                </thead>
                <tbody>
                    {this.renderTableComponent(items)}
                </tbody>
            </table>
        );
    }

    render() {
        return (
            <div>
                <div className="">
                    <select
                        value={this.state.searchTarget || this.state.keys[0]}
                        onChange={this.handleSearchTargetChange}
                        className="styled-select"
                    >
                        {this.selectMenu()}
                    </select>
                </div>
                <div className="">
                    <select
                        value={this.state.searchMode}
                        onChange={this.handleSearchModeChange}
                        className="styled-select"
                    >
                        {this.selectSearchMode()}
                    </select>
                </div>
                <form action="">
                    <input className="textbox" type="text" placeholder="検索したいキーワードを入力してください" onChange={this.handleChange} />
                </form>
                <h3 className="subtitle">ヒットしたデータ一覧</h3>
                {this.renderTable(this.state.hitItems)}
                <button className="btn btn-border" onClick={this.handleTriggerReadFile}>
                    Import
                </button>
                <form style={{ display: 'none' }}>
                    <input
                        type="file"
                        accept="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        ref={this.fileInput}
                        onChange={(e) => {
                            e.preventDefault();
                            this.handleReadFile(e.currentTarget.files[0]);
                        }}
                    />
                </form>
                <h3 className="subtitle">読み込みデータ一覧</h3>
                {this.renderTable(this.state.excelData)}
            </div>
        );
    }
}

export default ReactPoorSearch;
